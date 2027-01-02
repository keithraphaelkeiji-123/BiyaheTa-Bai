// The Crash at Crush: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { posterP } from "./world_sets";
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
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; sz?: number; lights?: boolean };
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
const { Rm, at3 } = TT;
type P2 = [number, number];
const SK = ["#fff1dd", "#efc49c", "#c98d62", "#e8b88e"];
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const x = 200 + 95 * Math.sin(seed * 3 + i * 1.9), y = 150 + 50 * Math.cos(seed * 2 + i * 2.3), r = 70 + 30 * Math.sin(i * 1.3 + seed);
    g.fillStyle = `rgba(${c},${(a * (0.55 + 0.1 * (i % 3))).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const dotB = (p: Pen) => p.ell(50, 50, 38, 36, "#ffffff", 9);

// ---------------- our cast (all original designs) ----------------
const RED = "#c8303a";
/** William Crush: a mustard suit, a cream hat, a big black moustache */
const CR: Outfit = { cut: "coat", tie: "#c8303a", jacket: "#e0a02c", pants: "#6a4434", boots: "#3a241c", hat: "fedora", cap: "#f0e0b4", hair: "#2a2028", moustache: "#2a2028", buttons: "#8a3a2c", belt: "#c8303a", skin: SK[0] };
const CROLD: Outfit = { ...CR, hair: "#f0ece4", moustache: "#f0ece4", beard: "#f0ece4", jacket: "#c89a48" };
const ENG = (v: number): Outfit => ({ jacket: ["#4a6a9a", "#5a7a6a", "#7a6a9a", "#4a6a9a"][v % 4], pants: "#3a4a6a", boots: "#1f1a24", hat: "cap", cap: ["#3a4a6a", "#4a4a52", "#5a4a40"][v % 3], hair: ["#5a5058", "#c8763a", "#2f2428", "#d8d0c8"][v % 4], moustache: ["#5a5058", undefined, "#2f2428", "#d8d0c8"][v % 4], beard: v % 4 === 1 ? "#c8763a" : undefined, buttons: "#f0c850", belt: "#2a2430", skin: SK[(v + 1) % 4], build: v % 3 === 1 ? "stout" : undefined });
const BOSS: Outfit = { cut: "coat", tie: "#8a2430", jacket: "#33384e", pants: "#33384e", boots: "#1c1a22", hat: "tophat", cap: "#2f2f3c", hair: "#d8d0c8", moustache: "#d8d0c8", buttons: "#f0c850", belt: "#f4f0e4", skin: SK[1], build: "stout" };
const PHOTO: Outfit = { cut: "vest", jacket: "#8a7a9a", pants: "#4a4458", boots: "#2a2024", hat: "hair", hair: "#7a4a2c", moustache: "#7a4a2c", buttons: "#f0e0c0", belt: "#4a3a48", skin: SK[0] };
const YARD: Outfit = { cut: "braces", jacket: "#9a6a44", pants: "#5a5a6a", boots: "#3a2a24", hat: "cap", cap: "#5a5058", hair: "#8a8488", beard: "#8a8488", buttons: "#e0c080", belt: "#3a2a24", skin: SK[3], build: "stout" };
const MAN = (v: number): Outfit => ({ jacket: ["#5a7a9a", "#c8a878", "#7a8a6a", "#b86a54", "#8a7a9a", "#d8c8a4"][v % 6], pants: ["#5a5460", "#8a7a68", "#4a5468"][v % 3], boots: "#3a2a24", hat: v % 3 === 2 ? "boater" : v % 2 ? "cap" : "fedora", cap: v % 2 ? ["#6a5a4a", "#4a6a94", "#8a4a3c"][v % 3] : ["#8a6a4a", "#5a5058", "#7a5a3c"][v % 3], hair: ["#5a3422", "#2f2428", "#c8763a", "#8a8488"][v % 4], moustache: [undefined, "#2f2428", "#c8763a", undefined, "#5a3422"][v % 5], buttons: "#f0e0c0", skin: SK[v % 4], build: v % 4 === 1 ? "stout" : undefined });
const LADY = (v: number): Outfit => { const c = ["#c8584c", "#4a7a9a", "#8a6aa0", "#d89a3c", "#5a8a6a"][v % 5]; return { jacket: c, dress: c, pants: c, boots: "#3a2a24", hat: "ladyhat", cap: ["#f0dfb4", "#7a3a4a", "#e8c8a0", "#4a5a78", "#f4ead0"][v % 5], hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850"][v % 4], belt: "#f4ead0", buttons: "#f4ead0", skin: SK[v % 4] }; };
const KID = (v: number): Outfit => ({ ...MAN(v), hat: "cap", moustache: undefined, build: "kid" });

// ---------------- props ----------------
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC, font = "serif", w = 0) => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; const tw = g.measureText(s).width; if (w && tw > w) g.font = `bold ${Math.floor((px * w) / tw)}px ${font}`; g.fillText(s, x, y); };
const g3 = (p: Pen, f: () => void) => { p.g.save(); f(); p.g.restore(); };
const starP = (p: Pen, x: number, y: number, r0: number, r1: number, n: number, c: string, lw: number, rot = 0) => { const P: P2[] = []; for (let i = 0; i < 2 * n; i++) { const a = (i * Math.PI) / n + rot, r = i % 2 ? r0 : r1; P.push([x + r * Math.cos(a), y + r * Math.sin(a) * 0.94]); } p.poly(P, c, lw); };
const smack = (p: Pen) => { starP(p, 200, 200, 108, 186, 10, "#ffd84a", 13); starP(p, 200, 200, 60, 112, 10, "#fff6d0", 0, 0.1); };
/** the big blast: red, orange, yellow, white, all inked; k = shape */
const fireD = (k: number) => (p: Pen) => { starP(p, 300, 300, 212 + 10 * (k % 2), 284, 13, "#d8402c", 15, k * 0.4); starP(p, 300, 300, 160, 226, 12, "#f08a2c", 0, k * 0.7); starP(p, 300, 300, 108, 164, 11, "#ffd04a", 0, k); starP(p, 300, 300, 58, 94, 9, "#fff8dc", 0, k * 1.3); };
const ringD = (p: Pen) => { p.arc(300, 300, 270, 270, 0, 360, 30, "rgba(255,244,214,.9)"); };
/** hot iron: a jagged plate with a glowing edge */
const shrD = (k: number) => (p: Pen) => { const P: P2[][] = [[[20, 60], [96, 18], [110, 40], [184, 34], [176, 120], [150, 116], [140, 168], [58, 160], [62, 128], [24, 126]], [[8, 66], [60, 74], [188, 40], [194, 84], [120, 108], [70, 122], [16, 112], [38, 90]], [[24, 20], [92, 26], [96, 104], [180, 112], [172, 176], [30, 166]]]; p.poly(P[k % 3], "#4e4a5c", 13); p.poly(P[k % 3].slice(0, 3), "#ff9a3c", 0); for (const [x, y] of [[78, 96], [118, 92]] as const) p.ell(x, y, 9, 9, "#8a8698", 5); };
const plateD = (p: Pen) => { p.poly([[14, 14], [586, 14], [586, 166], [14, 166]], "#7a4a2c", 14); p.poly([[36, 34], [564, 34], [564, 146], [36, 146]], "#f0c860", 7); word1(p, "WILLIAM CRUSH", 300, 93, 66, "#4a2420", "serif", 490); };
const tickD = (p: Pen) => { p.poly([[10, 12], [310, 12], [310, 60], [296, 80], [310, 100], [310, 148], [10, 148], [10, 100], [24, 80], [10, 60]], "#f8e4a8", 10); word1(p, "ONE RIDE", 160, 56, 46, RED, "serif"); word1(p, "TO CRUSH", 160, 108, 40, "#3a2430", "serif"); };
const tick0 = (p: Pen) => { p.poly([[10, 12], [310, 12], [310, 60], [296, 80], [310, 100], [310, 148], [10, 148], [10, 100], [24, 80], [10, 60]], "#f8e4a8", 10); word1(p, "KATY", 160, 58, 56, RED, "serif"); word1(p, "ONE TRIP", 160, 110, 40, "#3a2430", "serif"); };
const tagD = (p: Pen) => { p.stroke([[60, 100], [60, 10]], 9, "#e8d8b0"); p.poly([[20, 96], [60, 60], [300, 60], [300, 200], [20, 200]], "#f8ecc8", 12); p.ell(62, 100, 12, 12, INKC, 0); word1(p, "SCRAP", 170, 146, 74, RED, "sans-serif", 210); };
const toyD = (c: string, t2: string) => (p: Pen) => { p.poly([[24, 40], [130, 40], [130, 176], [24, 176]], c, 12); p.poly([[10, 26], [146, 26], [146, 48], [10, 48]], t2, 10); p.poly([[46, 66], [106, 66], [106, 116], [46, 116]], "#f0d088", 7); p.poly([[130, 88], [310, 88], [310, 176], [130, 176]], c, 12); p.poly([[290, 80], [348, 80], [348, 180], [290, 180]], "#3a3440", 10); p.poly([[296, 80], [284, 28], [352, 28], [340, 80]], "#3a3440", 9); p.ell(220, 82, 24, 18, "#e0b048", 9); p.poly([[346, 164], [408, 214], [338, 214]], t2, 10); for (const [x, r] of [[74, 36], [180, 36], [290, 24]] as const) { p.ell(x, 222 - r, r, r, "#3a3440", 9); p.ell(x, 222 - r, r * 0.55, r * 0.55, t2, 0); p.ell(x, 222 - r, 7, 7, "#e0b048", 0); } };
const freeD = (p: Pen) => { p.poly([[14, 14], [486, 14], [486, 306], [14, 306]], "#fbf4e2", 14); word1(p, "THE SHOW:", 250, 82, 66, "#3a2430"); word1(p, "FREE!", 250, 206, 156, RED, "sans-serif"); };
const flagP = (k: number) => (p: Pen) => { p.stroke([[30, 500], [30, 10]], 20, INKC); p.stroke([[30, 498], [30, 14]], 11, "#a8743f"); const w = 14 * k; p.poly([[34, 20], [130, 30 + w], [240, 20 - w], [330, 34 + w], [326, 170 + w], [230, 156 - w], [130, 168 + w], [34, 158]], RED, 11); word1(p, "HERE", 180, 98, 76, "#fbf0d2", "sans-serif", 230); };
const kettD = (p: Pen) => { p.arc(200, 120, 100, 84, 190, 350, 24, INKC); p.arc(200, 120, 100, 84, 190, 350, 12, "#8a94a4"); p.poly([[300, 190], [390, 116], [404, 134], [322, 262]], "#b8c0cc", 12); p.poly([[92, 170], [308, 170], [344, 330], [56, 330]], "#b8c0cc", 14); p.poly([[120, 188], [160, 188], [146, 306], [98, 306]], "#e4eaf0", 0); p.ell(200, 164, 92, 22, "#8a94a4", 11); p.ell(200, 138, 16, 14, RED, 8); };
const gaugeD = (v: number) => (p: Pen) => { p.ell(200, 200, 186, 186, "#e0b048", 15); p.ell(200, 200, 156, 156, "#fbf4e2", 10); const A = (u: number) => ((-220 + 260 * u) * Math.PI) / 180; p.arc(200, 200, 126, 126, -30, 40, 26, "#e0443a"); for (let i = 0; i <= 8; i++) { const a = A(i / 8); p.stroke([[200 + 108 * Math.cos(a), 200 + 108 * Math.sin(a)], [200 + 134 * Math.cos(a), 200 + 134 * Math.sin(a)]], 10, INKC); } word1(p, "STEAM", 200, 290, 40, INKC, "sans-serif"); const a = A(v); p.stroke([[200 - 26 * Math.cos(a), 200 - 26 * Math.sin(a)], [200 + 116 * Math.cos(a), 200 + 116 * Math.sin(a)]], 15, RED); p.ell(200, 200, 19, 19, INKC, 0); };
const thinkD = (k: number) => (p: Pen) => { for (const [x, y, r] of [[130, 170, 92], [250, 110, 100], [380, 130, 96], [440, 220, 84], [330, 280, 92], [190, 270, 92]] as const) p.ell(x, y, r, r * 0.86, "#fbf8f0", 14); for (const [x, y, r] of [[130, 170, 88], [250, 110, 96], [380, 130, 92], [440, 220, 80], [330, 280, 88], [190, 270, 88], [290, 200, 120]] as const) p.ell(x, y, r, r * 0.86, "#fbf8f0", 0); p.ell(110, 392, 30, 24, "#fbf8f0", 10); p.ell(56, 446, 18, 14, "#fbf8f0", 8); if (k > 0) g3(p, () => { p.g.translate(286, 200); p.g.scale(0.44 + 0.05 * k, 0.4 + 0.05 * k); p.g.translate(-300, -300); fireD(k)(p); }); else g3(p, () => { p.g.translate(150, 120); p.g.scale(0.68, 0.68); toyD("#c23a34", "#3f7a4a")(p); }); };
const capeD = (p: Pen) => { p.poly([[12, 40], [70, 8], [210, 8], [268, 40], [250, 66], [30, 66]], "#f0e0b4", 11); };
/** a card of news, 520 x 640 */
const newsD = (p: Pen) => { p.poly([[14, 14], [506, 14], [506, 626], [14, 626]], "#f4eedc", 13); word1(p, "THE DAILY NEWS", 260, 62, 48, INKC, "serif", 440); p.stroke([[40, 98], [480, 98]], 6, INKC); word1(p, "CRASH AT", 260, 156, 88, INKC, "serif", 440); word1(p, "CRUSH!", 260, 244, 110, RED, "serif", 440); p.poly([[50, 312], [470, 312], [470, 500], [50, 500]], "#b8c4c0", 8); g3(p, () => { p.g.beginPath(); p.g.rect(54, 316, 412, 180); p.g.clip(); starP(p, 260, 410, 50, 96, 10, "#f0c040", 8); g3(p, () => { p.g.translate(58, 374); p.g.rotate(-0.2); p.g.scale(0.5, 0.5); toyD("#6a6470", "#8a8490")(p); }); g3(p, () => { p.g.translate(462, 330); p.g.scale(-0.5, 0.5); p.g.rotate(-0.0); toyD("#8a8490", "#6a6470")(p); }); }); for (let i = 0; i < 4; i++) p.stroke([[50, 530 + i * 24], [i === 3 ? 300 : 470, 530 + i * 24]], 6, "#a8a090"); };
/** a plate camera on its tripod, 300 x 520; broken = one leg gone, lens cracked */
const camD = (broken: boolean) => (p: Pen) => { for (const [x, y] of broken ? [[60, 500], [150, 420]] : [[40, 505], [150, 505], [260, 505]]) { p.stroke([[150, 210], [x, y]], 22, INKC); p.stroke([[150, 210], [x, y]], 12, "#a8743f"); } p.poly([[60, 50], [240, 50], [240, 210], [60, 210]], "#8a5236", 13); p.poly([[80, 66], [220, 66], [220, 194], [80, 194]], "#5a3428", 8); p.ell(150, 130, 50, 50, "#e0b048", 11); p.ell(150, 130, 33, 33, "#2c3648", 7); if (broken) { p.stroke([[128, 108], [150, 134], [138, 158]], 6, "#e8f0f4"); p.stroke([[150, 134], [174, 122]], 6, "#e8f0f4"); } else p.ell(140, 118, 9, 9, "#e8f0f4", 0); };
const bandD = (p: Pen) => { p.poly([[4, 60], [190, 6], [198, 40], [12, 96]], "#fbf8f0", 9); p.poly([[74, 34], [150, 12], [160, 84], [90, 104]], "#fbf8f0", 9); p.stroke([[96, 46], [142, 34]], 5, "#d0c8bc"); p.stroke([[100, 82], [146, 70]], 5, "#d0c8bc"); };
const parasD = (p: Pen) => { p.stroke([[60, 230], [330, 120]], 18, INKC); p.stroke([[62, 229], [330, 120]], 9, "#a8743f"); p.poly([[180, 30], [260, 26], [330, 110], [330, 210], [260, 260], [230, 170]], "#e8a8a0", 12); p.stroke([[330, 120], [232, 168]], 7, "#c8706a"); p.stroke([[330, 120], [262, 28]], 7, "#c8706a"); };
const hatD = (c: string) => (p: Pen) => { p.ell(170, 150, 156, 38, c, 12); p.poly([[84, 148], [98, 48], [168, 66], [240, 44], [256, 148]], c, 12); p.poly([[84, 128], [256, 128], [258, 152], [82, 152]], "#3a2430", 0); };
const flowerD = (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 60 + i * 34; p.stroke([[120, 250], [x, 90 + 14 * Math.abs(i - 2)]], 9, "#4a7a3c"); } for (let i = 0; i < 5; i++) { const x = 60 + i * 34, y = 80 + 14 * Math.abs(i - 2); for (let j = 0; j < 5; j++) { const a = j * 1.257; p.ell(x + 15 * Math.cos(a), y + 15 * Math.sin(a), 11, 11, "#fbf8f0", 5); } p.ell(x, y, 9, 9, "#f0c040", 0); } p.poly([[88, 190], [152, 190], [140, 262], [100, 262]], "#c8a878", 9); };
const watchD = (p: Pen) => { p.stroke([[150, 60], [150, 10], [260, 40]], 9, "#e0b048"); p.ell(150, 170, 116, 116, "#e0b048", 13); p.ell(150, 170, 90, 90, "#fbf4e2", 8); p.stroke([[150, 170], [150, 106]], 11, INKC); p.stroke([[150, 170], [194, 190]], 11, INKC); p.ell(150, 52, 17, 14, "#e0b048", 8); };
const boxO = (p: Pen) => { p.poly([[150, 110], [170, 20], [250, 30], [240, 110]], "#f8ecc8", 9); word1(p, "CRASH", 206, 70, 22, RED); g3(p, () => { p.g.translate(20, 20); p.g.scale(0.38, 0.38); toyD("#c23a34", "#3f7a4a")(p); }); p.poly([[14, 104], [326, 104], [306, 250], [34, 250]], "#c8955c", 12); p.stroke([[60, 150], [280, 150]], 8, "#a87444"); };
const moneyD = (p: Pen) => { p.ell(100, 100, 82, 82, "#f0c040", 12); p.ell(100, 100, 58, 58, "#ffdc6a", 6); word1(p, "$", 100, 104, 90, "#8a5a1c", "serif"); };
const starD = (p: Pen) => { p.poly([[80, 6], [94, 64], [154, 80], [94, 96], [80, 154], [66, 96], [6, 80], [66, 64]], "#fff8d8", 0); };
const tumbD = (p: Pen) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; p.g.save(); p.g.translate(150, 150); p.g.rotate(a); p.arc(0, 0, 118 - i * 5, 70 + i * 6, 0, 300, 9, i % 2 ? "#a87a48" : "#7a5634"); p.g.restore(); } };
/** the throttle, tied open with rope: 700 x 420 */
const thrD = (p: Pen) => { p.stroke([[40, 210], [560, 120]], 52, INKC); p.stroke([[44, 209], [556, 121]], 34, "#d4d8e0"); p.ell(590, 114, 56, 56, "#c8303a", 13); p.ell(574, 98, 14, 12, "#f08a80", 0); p.ell(60, 206, 40, 40, "#e0b048", 12); for (let i = 0; i < 5; i++) { p.stroke([[330 + i * 22, 100], [352 + i * 22, 224]], 26, INKC); p.stroke([[330 + i * 22, 102], [352 + i * 22, 222]], 15, "#e8c880"); } p.stroke([[352, 220], [330, 320], [372, 390]], 22, INKC); p.stroke([[352, 220], [330, 320], [372, 388]], 12, "#e8c880"); p.stroke([[430, 220], [470, 300], [440, 372]], 22, INKC); p.stroke([[430, 220], [470, 300], [440, 370]], 12, "#e8c880"); };
const brushD = (p: Pen) => { p.stroke([[60, 250], [60, 130]], 34, INKC); p.stroke([[60, 248], [60, 132]], 20, "#a8643a"); p.poly([[16, 60], [104, 60], [110, 132], [10, 132]], "#8a94a4", 10); p.poly([[18, 60], [30, 10], [90, 10], [102, 60]], "#f4ead0", 9); };
const SMK = "214,196,170", GRY = "150,146,156", DRK = "92,84,92", STM = "244,244,248";
const horse = (coat: string, mane: string, ph: number, cloth = "") => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph;
  const leg = (x: number, y: number, a: number, c: string) => { const kx = x + Math.sin(a) * 120, ky = y + Math.cos(a) * 120, b = a > 0 ? a * 0.3 : a * 1.4, fx = kx + Math.sin(b) * 125, fy = ky + Math.cos(b) * 125; p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx + 4, fy + 6, 22, 14, "#2a2420", 4); };
  p.line([[200, 300], [160, 350 + 14 * Math.sin(w)], [150, 450 + 14 * Math.sin(w + 1)]], mane, 40);
  leg(250, 370, 0.5 * Math.sin(w), dark); leg(500, 370, 0.5 * Math.sin(w + Math.PI), dark); p.ell(380, 320, 200, 100, coat, 8); leg(280, 380, 0.5 * Math.sin(w + Math.PI), coat); leg(530, 380, 0.5 * Math.sin(w), coat);
  if (cloth) p.poly([[300, 226], [460, 222], [480, 400], [390, 420], [290, 404]], cloth, 9);
  const hx = 650, hy = 150 + 6 * Math.sin(w * 2); p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8); p.line([[520, 262], [575, 215], [hx - 14, hy + 4]], mane, 30);
  p.g.save(); p.g.translate(hx + 20, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2)); p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6); p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6); p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12, 2, 7, 8, INKC, 0); p.ell(118, 34, 6, 5, INKC, 0); p.line([[-10, 30], [60, 52], [120, 40]], "#3a2a1e", 8); p.g.restore();
};
const sun = new THREE.Vector3(), EU = new THREE.Euler();
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 0.8) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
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
  const ROOMK: Record<number, number> = { 3: 1, 4: 0, 7: 4, 8: 1, 9: 0, 16: 1, 17: 2, 18: 2, 23: 5, 31: 3, 32: 0, 33: 1, 34: 1 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };

  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };
  const B0 = { blob: false };



  const R0 = (x: number, y: number, z: number) => Rm(0, x, y, z), R1 = (x: number, y: number, z: number) => Rm(1, x, y, z), R2 = (x: number, y: number, z: number) => Rm(2, x, y, z), R3 = (x: number, y: number, z: number) => Rm(3, x, y, z), R4 = (x: number, y: number, z: number) => Rm(4, x, y, z), R5 = (x: number, y: number, z: number) => Rm(5, x, y, z);
  const FW = { x: cam.right.z, z: -cam.right.x };
  const puff = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.9; if (u > 0 && u < 1) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.62; card(out, `pf${key}${q(u, 8)}${k}`, 400, 300, smokeDraw((k % 5) + 1, q(0.7 * (1 - u), 10), "214,188,150"), [at[0] + w * Math.sin(a) * (0.4 + u), at[1] + w * 0.25 * (0.3 + u), at[2] + 0.2 + 0.1 * k], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); } };
  const wv = (k: number, r = 8) => q(0.72 + 0.22 * Math.sin(t * r + k * 1.7), 6), ht = (k: number, a = 5, r = 5) => q(a * Math.sin(t * r + k * 1.3), 4);
  const bobY = (i: number, r = 9, a = 0.05) => a * Math.abs(Math.sin(t * r + i * 1.3));
  const man = (k: number, o: Outfit, key: string, x: number, z: number, fo: FrontOpts, y = 0, extra: Partial<Fig> = {}) => P(400 + k, o, key, O3(x, y, z), fo, extra);
  const smk = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.22; if (u > 0 && u < 1) card(out, "smack", 400, 400, smack, at, w * (0.6 + 0.6 * u), w * (0.6 + 0.6 * u), { rot: 0.3 * hh(w * 10, t0) }); };
  // ---- helpers of this story ----
  const table = (at: V3, spec: string, yaw = 0) => veh("table", spec, at, yaw);
  const COUNT = "3.7,0.8,1.0,#a86a3c,#6a3c2a,front", DESK = "2.5,0.95,0.86,#8a5236,#6a3c2a,front";
  const trail = (n: number, at: V3, dx: number, w: number, c: string, z = 0.2, life = 0.9) => { for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1; card(out, `dw${c}${k % 3}${q(1 - u, 8)}`, 400, 300, smokeDraw((k % 3) + 1, q(0.6 * (1 - u), 10), c), [at[0] + dx * u, at[1] + 0.15 + 0.5 * w * u, at[2] + z * (k % 2 ? 1 : -1)], w * (0.5 + 1.1 * u), w * 0.75 * (0.5 + 1.1 * u), { soft: true }); } };
  const horse1 = (at: V3, sc: number, coat: string, mane: string, ph: number) => { card(out, `hrs${coat}${ph}`, 860, 640, (p) => { p.g.translate(10, 10); horse(coat, mane, ph)(p); }, [at[0], at[1] + 1.02 * sc, at[2]], 2.75 * sc, 2.05 * sc); };
  const RY = 0.66, TZ = -8;
  /** an engine with its tender and n cars, the engine's origin at x (metres), going dir (+1 = right) at height RY */
  const train = (c: "red" | "green" | "old", x: number, dir: 1 | -1, n = 2, roll = 0, z = TZ, spin = x * 1.1) => { const yaw = dir > 0 ? 0 : Math.PI, j = 0.015 * Math.sin(t * 27 + dir), oy = roll > 0 ? 3.1 * Math.sin(roll) : 0; veh("loco", c, O3(x, RY + j + oy, z), yaw, { roll });
    if (!roll) for (const sd of [-1, 1]) { const a = spin + (sd > 0 ? 1.57 : 0); veh("rod", c, O3(x + dir * (0.15 + 0.48 * Math.cos(a)), RY + 0.9 + 0.48 * Math.sin(a), z + sd * 1.17), yaw); }
    veh("tender", c, O3(x - dir * (5.5 - 0.6 * Math.min(1, roll * 3)), RY - j, z), yaw, { roll: roll * 0.45, y: O3(0, RY + 2 * Math.sin(roll * 0.45), 0)[1] } as Partial<CarPlace>); const C = ["#c8743c", "#5a7a94", "#a8883c", "#8a5a6a"]; for (let i = 0; i < n; i++) { const tilt = roll * (0.55 - 0.2 * i); veh("box", C[(i + (c === "green" ? 2 : 0)) % 4], O3(x - dir * (11.7 + 8.1 * i - Math.min(1.6, roll * 4)), RY + 3.4 * Math.max(0, Math.sin(tilt)), z), yaw, { roll: tilt }); } };
  const stackS = (key: string, x: number, dir: number, spd: number, c = GRY, n = 14, size = 2.0) => smoke(key, O3(x + 3.75 * dir, 5.6, TZ), n, 1.5, size, 3.2, -dir * spd, -0.6, c, 0.9);
  const cylS = (key: string, x: number, dir: number, w = 0.9) => { for (const sd of [1]) smoke(key + sd, O3(x + 4.0 * dir, 1.3, TZ + 1.6 * sd), 5, 0.6, w, 0.4, -dir * 2.2, 1.0 * sd, STM, 0.8); };
  /** a figure at the crowd's edge, on the hillside */
  const folk = (k: number, x: number, z: number, e: Expr, amp = 1) => { const hy = Math.max(0, (-17 - z) * 0.3), o = k % 3 === 1 ? LADY(k) : MAN(k); P(100 + k, o, `fk${k}`, O3(x, hy + 0.12 * amp * Math.abs(Math.sin(t * 6 + k * 1.9)), z), stand(e, { wave: amp > 0.3 ? wv(k, 9) : 0.4, headTilt: ht(k, 6, 6), look: q(0.5 * Math.sin(k), 4) })); };
  const shards = (t0: number, n: number, spd: number, y0: number, sz: number, g2 = 9) => { const v = t - t0; if (v > 0 && v < 3) for (let k = 0; k < n; k++) { const a = Math.PI * (0.06 + 0.88 * hh(k, 1)), sp = spd * (0.6 + 0.8 * hh(k, 2)), x = Math.cos(a) * sp * v, y = y0 + Math.sin(a) * sp * v - (g2 / 2) * v * v, z = TZ + 1.8 + (hh(k, 3) - 0.15) * spd * 0.8 * v; if (y > 0.1) card(out, `shr${k % 3}`, 200, 200, shrD(k), O3(x, y, z), sz * (0.6 + 0.8 * hh(k, 4)), sz * (0.6 + 0.8 * hh(k, 4)), { rot: k + v * (5 + 8 * hh(k, 5)) }); } };
  const blast = (key: string, x: number, y: number, z: number, t0: number, w: number, life = 0.75) => { const u = (t - t0) / life; if (u > 0 && u < 1) { const g2 = smooth(Math.min(1, u * 3.2)) * (1 - 0.25 * u), k = Math.floor(u * 5); if (u < 0.72) card(out, `fir${k % 3}`, 600, 600, fireD(k % 3), O3(x, y, z), w * g2, w * g2, { rot: 0.2 * k }); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = w * 0.5 * (0.3 + 0.8 * u); card(out, `bl${key}${i % 4}${q(1 - u, 8)}`, 400, 300, smokeDraw((i % 4) + 1, q(0.95 * (1 - u) * Math.min(1, u * 4), 10), DRK), O3(x + r * Math.cos(a), y + r * Math.sin(a) * 0.8 + 2 * u, z - 0.3 + 0.05 * i), w * (0.3 + 0.4 * u), w * (0.24 + 0.32 * u), { soft: true }); } } };
  /** the smash: engines rear up nose to nose; t0 = the hit */
  const smash = (t0: number, v0: number) => { const u = t - t0, k = u > 0 ? 1 - Math.exp(-u * 9) : 0, d = u < 0 ? 5.75 - v0 * u : 5.75 - 1.5 * k, r = 0.46 * k + (u > 0 ? 0.05 * Math.sin(u * 20) * Math.exp(-u * 4) : 0); train("red", -d, 1, 2, r); train("green", d, -1, 2, r * 0.92); if (u < 0.1) { stackS("r", -d, 1, 5); stackS("g", d, -1, 5); cylS("r", -d, 1); cylS("g", d, -1); } if (u > 0) { const b2 = u / 0.5; if (b2 < 1) card(out, "smack", 400, 400, smack, O3(0, 3.0, TZ + 2.2), 7.4 * smooth(Math.min(1, b2 * 4)) * (1 - 0.3 * b2), 7.4 * smooth(Math.min(1, b2 * 4)) * (1 - 0.3 * b2), { rot: 0.2 }); shards(t0, 22, 9, 2.6, 0.6); for (let i = 0; i < 9; i++) { const s2 = i - 4; const uu = clamp01(u / 1.6); card(out, `sd${i % 4}${q(1 - uu, 8)}`, 400, 300, smokeDraw((i % 4) + 1, q(0.8 * (1 - uu) * Math.min(1, u * 8), 10), i % 2 ? SMK : GRY), O3(s2 * (0.8 + 1.4 * uu), 1.6 + (i % 3) * 0.9 + 2.4 * uu, TZ - 1.9 - 0.08 * i), 3.0 + 2.6 * uu, 2.3 + 2.0 * uu, { soft: true }); } } };
  const wreckAt = (s2 = 1) => { veh("wreck", "", O3(0, 0.4, TZ), 0, { s: s2 }); smoke("wk", O3(-1.2, 2.6, TZ), 12, 3.2, 3.0, 6, 2.2, 0, DRK, 0.85); smoke("wk2", O3(2.0, 2.2, TZ + 0.4), 9, 2.8, 2.4, 5, 1.6, 0, GRY, 0.8); for (let k = 0; k < 4; k++) { const w = 0.9 + 0.2 * Math.sin(t * 11 + k * 2); card(out, `flm${Math.floor(t * 9 + k) % 3}`, 200, 260, (p) => { const j = (Math.floor(t * 9 + k) % 3) * 14; p.poly([[100 + j - 14, 10], [150, 110], [180, 180], [140, 246], [60, 246], [22, 180], [56, 120]], "#f0702c", 11); p.poly([[104, 100], [136, 176], [118, 236], [82, 236], [66, 180]], "#ffd04a", 0); }, O3(-3 + 2 * k, 1.9 + 0.5 * Math.abs(1.5 - k) * -0.6, TZ + 1.6), 0.8, 1.04 * w); } };
  const FACE = (at: V3, dx: number, dy: number, w: number, key: string, cw: number, ch: number, d: (p: Pen) => void, rot = 0) => held(key, cw, ch, d, at, dx, dy, 0.1, w, { rot });
  switch (id) {
    case 1: smash(TT.T_HIT1, 1.9 + 0.9 * Math.max(0, t)); break; // two trains crash on purpose
    case 2: { [[-3.0, -18.0], [-1.7, -16.6], [-0.2, -17.2], [1.3, -16.5], [2.6, -17.4], [3.8, -16.7], [5.0, -17.6]].forEach(([x, z], k) => folk(k, x, z, (["laugh", "grin", "shock", "laugh", "grin", "smile", "laugh"] as Expr[])[k])); for (const [k, x, z] of [[0, -2.4, -19.6], [1, 3.2, -19.2], [2, 0.9, -20.4]] as const) card(out, "psl" + k, 300, 320, (p) => { p.stroke([[150, 310], [150, 40]], 13, "#a8743f"); p.poly([[14, 128], [60, 50], [150, 16], [240, 50], [286, 128], [218, 108], [150, 130], [82, 108]], ["#e8a8a0", "#f4ead0", "#9cc4d0"][k], 12); }, O3(x, 3.1 + 0.05 * Math.sin(t * 3 + k), z), 1.5, 1.6); flyers(0, 13, -40, 4, 9); break; }
    case 3: { // the man behind it
      table(O3(0, 0, -0.95), DESK); const at = O3(0, 0.1, -1.7); P(1, CR, "cr", at, stand(ex<Expr>(t, [0, "smile_closed"], [7.5, "proud"], [8.2, "smile_closed"], [TT.T_NAME, "laugh"]), { wave: t > 8.1 && t < 9.2 ? 0.94 : undefined, headTilt: ht(0, 5, 3) })); const u = clamp01((t - TT.T_NAME + 0.12) / 0.14); if (u > 0) { card(out, "plt", 600, 180, plateD, O3(0, 1.0 + 0.7 * (1 - u * u), -0.62), 0.7, 0.21, { rot: 0.25 * (1 - u) }); dust("pl", O3(0, 0.86, -0.6), TT.T_NAME + 0.02, 0.5); } for (const [k, x] of [[0, -0.85], [1, 0.85]] as const) card(out, "toy" + k, 420, 240, toyD(k ? "#3f8a50" : "#c23a34", k ? "#c23a34" : "#3f7a4a"), O3(x * 0.62, 0.99, -0.75), k ? -0.42 : 0.42, 0.24); break; }
    case 4: { // he sold train trips
      table(O3(0, 0, -1.2), COUNT); P(1, CR, "cr", O3(0.1, 0.1, -2.0), stand("grin", { wave: 0.9, headTilt: ht(0, 6, 5), look: q(0.6 * Math.sin(t * 2.4), 4) })); const n = t - 10.0; for (let k = 0; k < 4; k++) { const u = clamp01((n - 0.3 - 0.75 * k) / 0.45); if (u > 0 && u < 1) card(out, "tk0", 320, 160, tick0, O3(lerp(0.35, k % 2 ? 1.1 : -0.95, u), 1.45 + 0.5 * Math.sin(u * Math.PI), -0.9 + 0.3 * u), 0.42, 0.21, { rot: 0.6 * u * (k % 2 ? -1 : 1) }); } P(20, LADY(1), "ly1", O3(-1.05, 0, -0.35), stand("smile", { facing: 1, look: 0.7, wave: wv(1, 6), headTilt: ht(3) })); P(21, MAN(1), "mn1", O3(1.12, 0, -0.45), stand("grin", { facing: -1, look: -0.7, wave: wv(2, 6), headTilt: ht(4) })); break; }
    case 5: { // worn-out engines
      const sh = 0.05 * Math.sin(t * 23) * (Math.sin(t * 3) > 0 ? 1 : 0.3); veh("loco", "old", O3(-1.4 + sh, RY, TZ), 0, { roll: 0.012 * Math.sin(t * 17) }); veh("tender", "old", O3(-6.9, RY, TZ)); smoke("old", O3(2.35, 5.5, TZ), 8, 1.4, 1.5, 2.6, -1.6, 0.2, DRK, 0.85); smoke("lk", O3(0.7, 3.3, TZ + 1.0), 5, 0.7, 0.9, 1.4, 1.2, 0.8, STM, 0.8); { const u = t - 14.6; const x = 2.2 + 1.3 * Math.max(0, u), y = 0.46 + (u > 0 ? 0.3 * Math.abs(Math.sin(u * 7)) * Math.exp(-u * 1.5) : 0); veh("wheel", "", O3(x, y, -5.6), 0, { roll: -x * 2.2 }); } const a = O3(1.1, 0, -3.0); P(1, CR, "cr", a, stand(ex<Expr>(t, [0, "neutral"], [14.6, "pained"]), { wave: undefined, headTilt: ht(0, 6, 4), facing: -1, look: -0.5 })); P(7, YARD, "yd", O3(0.1, 0, -3.5), stand("sad", { facing: 1, look: 0.4, prop: "wrench", headTilt: q(7 * Math.sin(t * 5), 4) })); veh("scrap", "", O3(-3.0, 0, -4.4)); veh("barrel", "", O3(4.6, 0, -5.4)); flyers(-3, 12, -26, 3, 7); break; }
    case 6: { // a scrapyard
      veh("loco", "old", O3(-0.9, RY, TZ)); veh("tender", "old", O3(-6.4, RY, TZ)); smoke("old", O3(2.85, 5.5, TZ), 8, 1.4, 1.5, 2.6, -1.6, 0.2, DRK, 0.85); const v = pop(t, 16.95); if (v > 0.02) card(out, "tag", 320, 214, tagD, O3(1.6, 3.05, -5.6), 1.35 * v, 0.9 * v, { rot: 0.09 * Math.sin(t * 7) }); P(7, YARD, "yd", O3(1.1, 0, -4.4), stand(ex<Expr>(t, [0, "neutral"], [17.0, "smile_closed"]), { facing: 1, look: 0.6, wave: t > 16.7 ? 0.93 : undefined, headTilt: ht(2, 6, 5) })); P(1, CR, "cr", O3(2.15, 0, -4.5), stand(ex<Expr>(t, [0, "stern"], [17.6, "smile_closed"]), { facing: -1, look: -0.5, headTilt: q(8 * Math.sin(t * 9), 4), wave: undefined })); veh("scrap", "", O3(4.2, 0, -5.2)); break; }
    case 7: { // the posters
      const L: [number, number, number, number][] = [[-1.3, 3.0, 18.1, -0.05], [1.35, 2.9, 18.35, 0.06], [0.05, 3.15, 18.66, 0.0], [-1.35, 1.25, 19.0, 0.05], [1.45, 1.2, 19.2, -0.05], [-2.55, 2.3, 19.4, 0.07], [2.65, 2.2, 19.55, -0.06]]; L.forEach(([x, y, t0, r], k) => { const v = pop(t, t0); if (v > 0.02) wall(`post`, 500, 700, (p) => posterP(p.g, 500, 700), O3(x, y, -3.4 + 0.02 * k), 1.15 * v, { rot: r }); }); const at = O3(0.25, 0, -1.9); P(1, CR, "cr", at, stand(ex<Expr>(t, [0, "smile"], [18.66, "grin"], [19.2, "laugh"]), { wave: q(0.86 + 0.1 * Math.sin(t * 16), 8), headTilt: ht(0, 7, 7) })); tool("brs", 120, 260, brushD, at, 0.24, q(0.3 * Math.sin(t * 16), 14), 60, 220); veh("barrel", "", O3(-1.3, 0, -1.7), 0, { s: 0.7 }); { const w = clamp01((t - 18.7) / 0.9), x = lerp(-3.2, -0.9, w); if (w > 0) P(22, LADY(3), "ly3", O3(x, 0, -0.9), stand("shock", { facing: 1, look: 0.4, wave: wv(1, 9), headTilt: ht(5) })); } break; }
    case 8: { // two trains, head on, full speed
      table(O3(0, 0, -0.95), DESK); const c2 = [[20.0, 20.86], [21.3, 21.95]] as const, hit = t < 21.2 ? c2[0][1] : c2[1][1], st = t < 21.2 ? c2[0][0] : c2[1][0], u = clamp01((t - st) / (hit - st)), d = t < hit ? lerp(0.66, 0.25, u * u) : 0.25 + 0.3 * glide01((t - hit) / 0.34) * (t < 21.2 ? 1 : 0.35), up = t > hit ? 0.16 * Math.abs(Math.sin((t - hit) * 12)) * Math.exp(-(t - hit) * 4) : 0; P(1, CR, "cr", O3(0, 0.22, -1.75), stand(ex<Expr>(t, [0, "smile"], [20.86, "laugh"], [21.3, "grin"], [21.95, "laugh"]), { wave: 0.8, headTilt: ht(0, 7, 8) })); for (const [k, sd] of [[0, -1], [1, 1]] as const) card(out, "toy" + k, 420, 240, toyD(k ? "#3f8a50" : "#c23a34", k ? "#c23a34" : "#3f7a4a"), O3(sd * d, 1.02 + up, -0.6 + 0.02 * k), -sd * 0.52, 0.297, { rot: -sd * -0.5 * up * 4 }); smk("ty1", O3(0, 1.06, -0.5), 20.86, 0.5); smk("ty2", O3(0, 1.06, -0.5), 21.95, 0.62); break; }
    case 9: { // the show was free
      table(O3(0, 0, -1.2), COUNT); P(1, CR, "cr", O3(0.12, 0.1, -2.05), stand(ex<Expr>(t, [0, "smile"], [23.0, "grin"], [24.3, "laugh"]), { wave: 0.93, headTilt: ht(0, 6, 5) })); const fr = pop(t, 22.95); if (fr > 0.02) card(out, "fre", 500, 320, freeD, O3(-0.52, 2.72, -1.7), 1.06 * fr, 0.68 * fr, { rot: 0.05 * Math.sin(t * 4) - 0.06 }); for (let k = 0; k < 12; k++) { const t0 = 23.8 + 0.13 * k, u = clamp01((t - t0) / 0.3); if (u > 0) { const sd = k % 2 ? 1 : -1, ex2 = sd * (0.12 + 0.1 * (k % 3)), lay = Math.floor(k / 4); card(out, "mny", 200, 200, moneyD, O3(lerp(sd * 1.0, ex2, u), lerp(1.5, 1.1 + 0.13 * lay, u) + 0.4 * Math.sin(u * Math.PI), -0.86 + 0.01 * k), 0.24, 0.24, { rot: 4 * u }); } } [[-1.2, 0.0, 20], [1.22, -0.1, 21], [-2.0, 0.5, 23], [2.1, 0.5, 24]].forEach(([x, z, i], k) => P(i, k % 2 ? MAN(k + 1) : LADY(k), `qu${k}`, O3(x, 0.1 * Math.abs(Math.sin(t * 6 + k)), z - 0.3), stand("grin", { facing: x < 0 ? 1 : -1, look: x < 0 ? 0.7 : -0.7, wave: wv(k, 8), headTilt: ht(k) }))); break; }
    case 10: { // an empty valley
      const x = -2.6 + 1.3 * clamp01((t - 25.8) / 1.2) * 1.5, at = O3(x, 0, -3.0); if (t < 26.95) { walker(1, CR, "cr", at, 1, 0, "smile_closed", 1.9); held("flh", 360, 520, flagP(q(Math.sin(t * 9), 3)), at, 0.35, 1.55, 0.14, 0.8, { rot: -0.25 }); } else { const u = t - 26.95; P(1, CR, "cr", O3(-0.65, 0, -3.1), stand(ex<Expr>(t, [0, "smile_closed"], [27.2, "proud"]), { wave: 0.95, headTilt: ht(0, 5, 4) })); card(out, `flg${q(Math.sin(t * 9), 3)}`, 360, 520, flagP(q(Math.sin(t * 9), 3)), O3(0.3, 1.05 + 0.5 * Math.max(0, 1 - u * 8), -2.9), 1.45, 2.1); dust("fl", O3(-0.2, 0, -2.8), 27.02, 0.6); } { const u = t - 25.8; card(out, "tmb", 300, 300, tumbD, O3(4 - 2.8 * u, 0.4 + 0.3 * Math.abs(Math.sin(u * 4)), -5.2), 0.8, 0.8, { rot: 4 * u }); } flyers(3, 12, -34, 3, 8); break; }
    case 11: { // built for one day
      const T: [string, string, number, number, number][] = [["tent", "#c0463c", -4.2, -13, 27.9], ["tent", "#3f7a8a", 4.4, -13.6, 28.15], ["tent", "#d89a3c", -1.9, -16.4, 28.45], ["tent", "#c0463c", 2.0, -17, 28.75]]; T.forEach(([k, c, x, z, t0], i) => { const v = pop(t, t0); if (v > 0.02) { veh(k as Kind, c, O3(x, 0, z), 0, { sy: v, s: 1.15 }); dust(`tn${i}`, O3(x, 0, z + 2.6), t0, 1.8, 0.7); } }); for (const [k, x, sp, z] of [[0, -4.0, 2.6, -4.4], [1, 4.4, -2.3, -5.8]] as const) { const xx = x + sp * (t - 27.7), a = O3(xx, 0, z); walker(30 + k, MAN(k + 1), `bd${k}`, a, Math.sign(sp), 0, "stern", 2.4); card(out, "plk", 520, 70, (p) => { p.poly([[8, 12], [512, 12], [512, 58], [8, 58]], "#d0985c", 9); p.stroke([[40, 34], [470, 34]], 5, "#a8743f"); }, O3(xx, 2.12 + 0.03 * Math.sin(t * 14), z + 0.1), 2.5, 0.336); } P(1, CR, "cr", O3(0.75, 0, -2.6), stand("grin", { wave: wv(0, 10), headTilt: ht(0, 7, 7) })); held("plan", 460, 320, (p) => { p.poly([[14, 20], [446, 12], [440, 300], [20, 308]], "#4a7ab0", 12); word1(p, "TOWN", 230, 90, 80, "#e8f2fa", "sans-serif"); word1(p, "(1 DAY)", 230, 200, 80, "#e8f2fa", "sans-serif"); }, O3(0.75, 0, -2.6), -0.1, 0.92, 0.16, 0.62, { rot: 0.05 }); break; }
    case 12: { // a station, a grandstand, and a giant sign
      const rise = (t0: number) => pop(t, t0), a = rise(TT.T_STAT), b = rise(TT.T_GRAND), c = rise(TT.T_SIGN); if (a > 0.02) veh("depot", "", O3(3.0, 0, -14.6), 0, { sy: a, s: 0.82 }); if (b > 0.02) veh("stand", "full", O3(-3.0, 0, -13.6), 0, { sy: b, s: 0.82 }); if (c > 0.02) veh("bsign", "", O3(0, 0, -11.6), 0, { sy: c, s: 1.12 }); [[3.0, -12.6, TT.T_STAT], [-3.0, -12.2, TT.T_GRAND], [0, -11, TT.T_SIGN]].forEach(([x, z, t0], k) => { dust(`rs${k}`, O3(x, 0, z), t0, 2.6, 0.9); }); P(1, CR, "cr", O3(0.0, 0.14 * Math.abs(Math.sin(t * 7)), 1.6), stand(ex<Expr>(t, [0, "grin"], [31.6, "laugh"]), { wave: t < TT.T_GRAND ? 0.7 : 0.95, headTilt: ht(0, 7, 6) })); P(30, MAN(1), "bd0", O3(-1.35, 0, 0.0), stand("shock", { facing: 1, look: 0.5, wave: wv(2, 9), headTilt: ht(3) })); P(31, LADY(0), "bd1", O3(1.4, 0, -0.2), stand("grin", { facing: -1, look: -0.5, wave: wv(3, 9), headTilt: ht(4) })); veh("tent", "#3f7a8a", O3(-9.5, 0, -17), 0, { s: 1.2 }); veh("tent", "#c0463c", O3(9.5, 0, -18), 0, { s: 1.2 }); break; }
    case 13: { veh("bsign", "", O3(0, 0, -12.4), 0, { roll: 0.02 * Math.sin((t - 32.2) * 14) * Math.exp(-(t - 32.2) * 2) }); veh("tent", "#c0463c", O3(-6.2, 0, -19)); veh("tent", "#d89a3c", O3(6.4, 0, -19)); P(1, CR, "cr", O3(-0.9, 0, -9.6 + 2.0), stand("proud", { wave: 0.95, facing: 1, look: 0.4, headTilt: ht(0, 5, 4) })); for (let k = 0; k < 5; k++) { const u = (((t * 0.9 + k * 0.23) % 1) + 1) % 1, a = Math.sin(u * Math.PI) * 0.5; if (a > 0.05) card(out, "star", 160, 160, starD, O3([-1.9, 1.8, 0.4, 1.3, -1.2][k], [5.2, 5.1, 5.4, 2.9, 3.0][k], -11.9), a, a, { rot: u }); } flyers(2, 12, -30, 3, 8); break; }
    case 14: { // bigger than almost every real city
      veh("depot", "", O3(9.5, 0, -14.4)); veh("bsign", "", O3(1.8, 0, -14.2), 0, { s: 1.4 }); veh("stand", "full", O3(-7.0, 0, -13.2)); for (const [c, x, z] of [["#c0463c", -14.5, -15], ["#3f7a8a", 17, -16], ["#d89a3c", 21.5, -14], ["#c0463c", -19, -14]] as const) veh("tent", c, O3(x, 0, z), 0, { s: 1.1 }); const x = 8.5 - 5.2 * (1 - Math.exp(-(t - 33.7) * 0.5)) * 2.2; train("red", x, -1, 3); stackS("a", x, -1, 3); cylS("a", x, -1); for (let k = 0; k < 9; k++) { const sd = k % 2 ? 1 : -1, xx = sd * (6 - ((t * 1.3 + k * 1.37) % 5.2)) * (k % 3 === 0 ? 1.3 : 1), z = -3.6 + 0.85 * (k % 5); walker(40 + k, k % 3 === 1 ? LADY(k) : MAN(k), `wk${k}`, O3(xx, 0, z), -sd, 0, "grin", 1.9); } flyers(0, 13, -34, 4, 9); break; }
    case 15: { // a giant kettle under pressure
      const tr2 = 0.02 * Math.sin(t * 40); veh("loco", "red", O3(-0.2 + tr2, RY, TZ)); veh("tender", "red", O3(-5.7, RY, TZ)); smoke("eng", O3(3.55, 5.5, TZ), 10, 1.3, 1.7, 3.2, -1.4, 0.3, GRY, 0.9); for (const [k, x, y] of [[0, 0.2, 3.3], [1, 2.6, 1.4], [2, 1.5, 3.1]] as const) if (Math.sin(t * 2.2 + k * 2) > -0.2) smoke("jt" + k, O3(x, y, TZ + 1.0), 6, 0.5, 0.7, k === 1 ? 0.2 : 1.6, 0.4, 1.5, STM, 0.85); const pr = q(0.55 + 0.3 * glide01((t - 40.4) / 1.4) + 0.03 * Math.sin(t * 26), 40); card(out, `gau${pr}`, 400, 400, gaugeD(pr), O3(1.8, 3.0, -6.5), 1.1, 1.1); const at = O3(1.3, 0, -4.7); P(5, ENG(0), "en0", at, stand(ex<Expr>(t, [0, "neutral"], [40.4, "smile"], [41.5, "nervous"]), { wave: 0.95, headTilt: ht(1, 6, 5) })); held("ket", 420, 350, kettD, at, 0.42, 1.42 + 0.03 * Math.sin(t * 24), 0.16, 0.52, { rot: q(0.1 * Math.sin(t * 20), 20) }); { const a = near(at, 0.68, 1.56, 0.14); smoke("kt", a, 6, 0.6, 0.45, 0.7, 0.3, 0, STM, 0.9); } break; }
    case 16: { // would they explode?
      const at = O3(-0.25, 0.1, -1.2); P(1, CR, "cr", at, stand(ex<Expr>(t, [0, "neutral"], [42.7, "nervous"]), { wave: undefined, look: 0.5, headTilt: ht(0, 5, 3) })); const k = t < 42.6 ? 0 : 1 + (Math.floor((t - 42.6) * 9) % 3), v = pop(t, 42.05); if (v > 0.02) card(out, `thk${k}`, 540, 470, thinkD(k), O3(0.3, 2.42, -1.35), 0.8 * v, 0.7 * v, { rot: 0.03 * Math.sin(t * 4) }); sweat(at, 3); break; }
    case 17: { // he asked the engineers
      const at = O3(-0.72, 0, -1.2); P(1, CR, "cr", at, stand(ex<Expr>(t, [0, "smile"], [44.7, "nervous"]), { facing: 1, look: 0.8, wave: wv(0, 7), headTilt: ht(0, 7, 6) })); [[-0.1, -2.0, 0], [0.36, -1.6, 1], [0.86, -2.0, 2], [1.28, -1.6, 3]].forEach(([x, z, v]) => P(50 + v, ENG(v), "en" + v, O3(x, 0, z), stand(v === 1 ? "stern" : "neutral", { facing: -1, look: -0.6, prop: v % 2 === 0 ? "hug" : undefined, wave: v % 2 ? undefined : undefined, headTilt: ht(v, 4, 3) }))); break; }
    case 18: { // all but one said no
      [[-0.55, -1.7, 0], [0.15, -1.45, 1], [-1.2, -1.4, 2]].forEach(([x, z, v]) => P(50 + v, ENG(v), "en" + v, O3(x, 0, z), stand(t > 46.0 ? "smile_closed" : "stern", { headTilt: q(11 * Math.sin((t - 45.4) * 13 + v), 3), prop: v % 2 === 0 ? "hug" : undefined, wave: v % 2 ? undefined : undefined }))); const a = O3(1.0, 0, -1.35); P(53, ENG(3), "en3", a, stand(ex<Expr>(t, [0, "neutral"], [TT.T_BUT, "nervous"]), { wave: t > TT.T_BUT - 0.1 ? 0.97 : undefined, headTilt: ht(2, 5, 9), look: -0.4 })); if (t > 45.9) sweat(a, 3); break; }
    case 19: { // nose to nose
      const k = 1 - Math.exp(-Math.max(0, t - 46.9) * 1.7), d = lerp(11.5, 6.0, clamp01(k * 1.02)) + (t > TT.T_NOSE ? 0.14 * Math.abs(Math.sin((t - TT.T_NOSE) * 7)) : 0); train("red", -d, 1, 1); train("green", d, -1, 1); stackS("r", -d, 1, 1.4, GRY, 9); stackS("g", d, -1, 1.4, GRY, 9); cylS("r", -d, 1); cylS("g", d, -1); const at = O3(0, 0.05, -4.6); P(1, CR, "cr", at, stand(ex<Expr>(t, [0, "grin"], [49.3, "stern"], [50.2, "grin"]), { wave: t > 49.9 ? 0.98 : wv(0, 6), headTilt: ht(0, 6, 5) })); break; }
    case 20: { // backed up the hills
      const u = Math.max(0, t - 51.15), d = 6.1 + 1.0 * u + 1.3 * u * u; train("red", -d, 1, 2); train("green", d, -1, 2); stackS("r", -d, 1, -2.5, GRY, 10); stackS("g", d, -1, -2.5, GRY, 10); cylS("r", -d, 1); cylS("g", d, -1); P(1, CR, "cr", O3(0, 0.05, -4.6), stand("grin", { wave: wv(0, 11), headTilt: ht(0, 8, 8) })); [[-2.6, 0.2, 2], [2.7, 0.4, 5], [-4.4, 1.6, 4], [4.6, 1.8, 7]].forEach(([x, z, k2]) => P(100 + k2, k2 % 3 === 1 ? LADY(k2) : MAN(k2), `fk${k2}`, O3(x, 0.1 * Math.abs(Math.sin(t * 6 + k2)), z - 3), stand("grin", { wave: wv(k2, 9), headTilt: ht(k2) }))); break; }
    case 21: { // the white horse
      const go2 = clamp01((t - 52.8) / 1.5), x = lerp(-2.1, 0.1, glide01(go2)), ph = go2 < 1 ? PH(t, 1.7, 12) : 0, by = go2 < 1 ? 0.05 * Math.abs(Math.sin(t * 11)) : 0.015 * Math.sin(t * 4); const sg = t > TT.T_SIGNAL - 0.05, rear = 0; void rear; P(1, CR, "cr", O3(x - 0.05, 0.72 + by, -3.5), stand(ex<Expr>(t, [0, "proud"], [54.4, "stern"], [54.8, "laugh"]), { wave: sg ? q(lerp(0.98, 0.5, clamp01((t - TT.T_SIGNAL - 0.15) / 0.15)), 8) : t > 54.3 ? 0.98 : 0.5, facing: 1, headTilt: ht(0, 4, 4) }), { blob: false }); horse1(O3(x, by * 0.5, -3.35), 1.12, "#f2eee6", "#c8c0b8", ph); blob(out, x, O3(0, 0, 0)[1], -3.4, 2.4); card(out, "legc", 120, 330, (p) => { p.stroke([[40, 20], [62, 150], [46, 270]], 48, INKC); p.stroke([[40, 22], [62, 150], [46, 268]], 34, "#6a4434"); p.poly([[24, 262], [66, 262], [108, 300], [24, 304]], "#3a241c", 10); }, O3(x - 0.02, 1.12 + by, -3.24), 0.34, 0.935); if (go2 < 1) trail(4, O3(x - 1.0, 0, -3.2), -1.2, 0.6, "226,196,150"); break; }
    case 22: { // the crew ties the throttle and jumps
      const x = TT.jumpX(t); train("red", x, 1, 2); stackS("j", x, 1, 4); cylS("j", x, 1); const u = t - TT.T_JUMP, land = 0.52; let at: V3, e: Expr = "stern", rl = 0; const x0 = TT.jumpX(TT.T_JUMP) - 2.0; if (u < 0) at = O3(x - 2.0, RY + 1.0, TZ + 1.42); else { const k = Math.min(1, u / land); at = O3(x0 + 1.9 * k, Math.max(0, (RY + 1.0) * (1 - k) + 0.5 * Math.sin(k * Math.PI)), TZ + 1.42 + 2.1 * k); e = "shock"; rl = k < 1 ? -0.5 * k : 0; } P(5, ENG(0), "en0", at, stand(u < 0 ? ex<Expr>(t, [0, "neutral"], [56.3, "nervous"], [57.0, "shock"]) : e, { wave: u < 0 ? wv(0, 14) : 0.97, headTilt: ht(1, 7, 9) }), { blob: u > land, roll: rl }); if (u < 0) { card(out, "thr", 700, 420, thrD, O3(x - 1.3, RY + 1.92, TZ + 1.62), 0.86, 0.516, { rot: 0.05 * Math.sin(t * 18) }); card(out, "dor", 200, 170, (p) => p.poly([[10, 10], [190, 10], [190, 160], [10, 160]], "#c23a34", 12), O3(x - 2.02, RY + 1.62, TZ + 1.55), 1.5, 0.95); } dust("ld", O3(x0 + 1.9, 0, TZ + 3.6), TT.T_JUMP + land, 0.9); for (let k = 0; k < 5; k++) { const w2 = (((t * 1.8 + k * 0.21) % 1) + 1) % 1; card(out, "spd", 300, 20, (p) => p.poly([[0, 10], [150, 4], [300, 10], [150, 16]], "rgba(255,250,232,.9)", 0), O3(x + 3 - 8 * w2, 0.9 + 0.7 * k, TZ + 2.4), 1.6, 0.06); } break; }
    case 23: { // nobody was driving
      const j = 0.02 * Math.sin(t * 31); card(out, "thr", 700, 420, thrD, O3(0.05 + j, 1.78 + j, -1.5), 1.35, 0.81, { rot: 0.03 * Math.sin(t * 27) }); card(out, "capH", 340, 200, hatD("#3a4a6a"), O3(-0.62 + j, 1.42 + 0.03 * Math.abs(Math.sin(t * 15)), -1.6), 0.5, 0.29, { rot: 0.1 * Math.sin(t * 13) }); smoke("cb", O3(-0.7, 2.7, -1.7), 6, 0.8, 0.6, 0.8, 1.2, 0.3, STM, 0.7); glowAt(O3(0, 1.0, -1.9), 1.6); break; }
    case 24: case 25: { const c = id === 24 ? "red" : "green", d2 = id === 24 ? 1 : -1, x = d2 * TT.runX(t), rj = 0.012 * Math.sin(t * 38); veh("loco", c, O3(x, RY + 0.03 * Math.abs(Math.sin(t * 24)), TZ), d2 > 0 ? 0 : Math.PI, { roll: rj }); veh("tender", c, O3(x - d2 * 5.5, RY, TZ), d2 > 0 ? 0 : Math.PI); for (let i = 0; i < 3; i++) veh("box", ["#c8743c", "#5a7a94", "#a8883c"][i], O3(x - d2 * (11.7 + 8.1 * i), RY, TZ), d2 > 0 ? 0 : Math.PI); smoke("fs", O3(x + 3.75 * d2, 5.6, TZ), 16, 0.9, 2.2, 1.6, -d2 * 15, 0, DRK, 0.9); for (const sd of [-1, 1]) smoke("fc" + sd, O3(x + 4.3 * d2, 1.2, TZ + 1.6 * sd), 6, 0.4, 1.0, 0.5, -d2 * 5, 1.6 * sd, STM, 0.85); for (let k = 0; k < 9; k++) { const u = (((t * 2.6 + hh(k, 1)) % 1) + 1) % 1; card(out, "spd2", 300, 20, (p) => p.poly([[0, 10], [150, 4], [300, 10], [150, 16]], "rgba(255,250,232,.9)", 0), O3(x + d2 * (9 - 14 * u), 0.6 + 4.2 * hh(k, 2), TZ + 1.9 + 1.0 * hh(k, 3)), 2.4, 0.07, { yaw: 0 }); } trail(5, O3(x + 4 * d2, 0.3, TZ + 1.5), -4 * d2, 1.0, "226,196,150", 0.4, 0.5); break; }
    case 26: smash(TT.T_HIT, 13); [[3.6, -3.2, 1], [-2.2, -2.2, 2]].forEach(([x, z, k]) => { void x; void z; void k; }); break;
    case 27: { // both boilers blew
      const u = t - TT.T_BOOM; if (u < 0) { const s2 = 0.03 * Math.sin(t * 44) * clamp01((t - 63.6) / 0.8); train("red", -4.25 + s2, 1, 1, 0.46); train("green", 4.25 - s2, -1, 1, 0.43); for (const [k, x, y] of [[0, -2, 4], [1, 2, 4.2], [2, 0, 3]] as const) smoke("hs" + k, O3(x, y, TZ + 1.6), 9, 0.7, 1.3, 2.4, x * 0.6, 1.2, STM, 0.9); glowAt(O3(0, 3.0, TZ + 2), 5 + 3 * clamp01((t - 63.6) / 0.9)); } else { veh("wreck", "", O3(0, 0.4, TZ)); blast("a", -1.8, 3.6, TZ + 2.6, TT.T_BOOM, 11, 1.0); blast("b", 2.4, 5.0, TZ + 2.2, TT.T_BOOM + 0.23, 12, 1.0); if (u < 0.5) card(out, "rng", 600, 600, ringD, O3(0, 3.4, TZ + 3), 5 + 34 * u, 5 + 34 * u, { soft: true }); shards(TT.T_BOOM, 40, 15, 3.4, 0.85); smoke("af", O3(0, 4, TZ - 0.5), 14, 1.6, 5.0, 8, 1.5, 0, DRK, 0.9); } break; }
    case 28: { // hot iron rained down
      wreckAt(); for (let k = 0; k < 15; k++) { const T0 = 65.1 + 0.16 * k, u = (t - T0) / 0.95; if (u > 0 && u < 1) { const x = (hh(k, 1) - 0.5) * 8.4, z = -6.3 + 0.6 * hh(k, 2), y = 9.5 * (1 - u * u), sz = 0.38 + 0.4 * hh(k, 3); card(out, `shr${k % 3}`, 200, 200, shrD(k), O3(x, y + 0.2, z), sz, sz, { rot: k + 7 * u }); for (let i = 1; i < 5; i++) card(out, `tr${q(1 - i / 5, 8)}`, 400, 300, smokeDraw(i, q(0.6 * (1 - i / 5), 10), DRK), O3(x, y + 0.2 + i * 0.42, z - 0.05), 0.5 + 0.12 * i, 0.4 + 0.1 * i, { soft: true }); } else if (u >= 1 && u < 1.8) dust(`hi${k}`, O3((hh(k, 1) - 0.5) * 8.4, 0, -6.3 + 0.6 * hh(k, 2)), T0 + 0.95, 0.6, 0.7); } [[-2.3, -5.4, 0, -0.4], [-0.9, -4.2, 1, -0.7], [0.6, -5.0, 2, 0.5], [1.9, -3.9, 4, 0.8], [3.0, -5.6, 5, 0.9], [-3.4, -4.0, 3, -1.0]].forEach(([x, z, k, vx]) => { const u = t - 65.2, xx = x + vx * u, zz = z + 1.5 * u; walker(100 + k, k % 3 === 1 ? LADY(k) : MAN(k), `fk${k}`, O3(xx, 0, zz), 0.2 * vx, 1, k % 2 ? "shock" : "nervous", 2.6, { headTilt: ht(k, 8, 9) }); }); break; }
    case 29: { // at least two people were killed
      const D2 = (x: number, y: number, z: number) => O3(30 + x, y, z); card(out, "htA", 340, 200, hatD("#e8d4a0"), D2(-0.42, 0.24, -0.5), 0.74, 0.435, { rot: 0.12 }); card(out, "prs", 350, 280, parasD, D2(0.4, 0.27, -0.8), 0.74, 0.592, { rot: -0.1 }); [[-1.0, -4.2, LADY(1), 1], [0.05, -4.6, MAN(0), 0], [0.92, -4.2, MAN(3), -1]].forEach(([x, z, o, f], k) => { const at = D2(x as number, 0, z as number); P(60 + k, { ...(o as Outfit), hat: k ? "hair" : (o as Outfit).hat }, `mr${k}`, at, stand("sad", { facing: f as 1, look: 0, headTilt: q((f as number) * 5 + 2 * Math.sin(t * 1.6 + k), 3), wave: undefined })); if (k) FACE(at, 0, 0.86, 0.46, `hh${k}`, 340, 200, hatD(k === 1 ? "#8a6a4a" : "#5a5058")); }); smoke("gr", D2(-4, 2.6, -9), 9, 5.5, 3.2, 3.0, 7, 0, "226,206,184", 0.4); for (let k = 0; k < 6; k++) { const u = (((t * 0.16 + hh(k, 4)) % 1) + 1) % 1; card(out, "ash", 30, 30, (p) => p.ell(15, 15, 9, 7, "rgba(120,110,112,.9)", 0), D2((hh(k, 1) - 0.5) * 3 + 0.2 * Math.sin(t + k), 2.8 * (1 - u), -1.4), 0.04, 0.04, { soft: true }); } break; }
    case 30: { // the photographer lost an eye
      const E2 = (x: number, y: number, z: number) => O3(60 + x, y, z), at = E2(-0.12, 0, -1.4); P(70, PHOTO, "pho", at, stand("sad", { headTilt: q(3 * Math.sin(t * 1.8), 3), wave: undefined })); FACE(at, -0.02, 1.47, 0.52, "bnd", 200, 110, bandD, 0); card(out, "cmB", 300, 520, camD(true), E2(0.52, 0.66, -1.6), 0.76, 1.317, { rot: -0.22 }); smoke("gr", E2(-4, 2.6, -9), 9, 5.5, 3.2, 3.0, 7, 0, "226,206,184", 0.4); break; }
    case 31: { // fired that same night
      table(O3(0.55, 0, -1.5), "2.2,0.9,0.9,#8a5236,#5a3422,front"); P(80, BOSS, "bos", O3(0.7, 0.06, -2.2), stand(ex<Expr>(t, [0, "stern"], [TT.T_FIRED, "angry"]), { facing: -1, look: -0.6, prop: t > TT.T_FIRED - 0.05 ? undefined : undefined, wave: t > TT.T_FIRED - 0.05 ? 0.95 : undefined, headTilt: ht(1, 6, t > TT.T_FIRED ? 10 : 4) })); const go2 = clamp01((t - 72.3) / 1.3), at = O3(lerp(-0.56, -0.6, go2), 0, -0.75); P(1, { ...CR, hat: "hair" }, "crh", at, stand(ex<Expr>(t, [0, "nervous"], [TT.T_FIRED, "shock"], [72.35, "sad"]), { noArms: false, prop: "hug", facing: t > 72.3 ? 0 : 1, look: t > 72.3 ? 0 : 0.5, headTilt: ht(0, 4, 4) })); held("bxo", 340, 260, boxO, at, 0.02, 0.98, 0.16, 0.66, { rot: 0.02 * Math.sin(t * 6) }); smk("fr", O3(1.18, 1.62, -1.9), TT.T_FIRED + 0.05, 0.4); card(out, "mon", 200, 200, (p) => p.ell(100, 100, 84, 84, "#f8ecc0", 9), O3(-0.75, 3.95, -3.42), 0.5, 0.5); for (const [x, y] of [[0.4, 4.2], [1.05, 3.6], [-0.3, 3.4], [0.75, 2.9]] as const) card(out, "star", 160, 160, starD, O3(x, y, -3.42), 0.12, 0.12); motes(8, 0, 2.6, -1.2, 3.4); break; }
    case 32: { // business boomed
      table(O3(0, 0, -1.4), COUNT); const u = clamp01((t - 73.5) / 0.4); if (t < 74.95) { const k = t > 74.7 ? 1 - glide01((t - 74.7) / 0.25) : 1; card(out, "nws", 520, 640, newsD, O3(0, 1.72, 0.35), 0.92 * smooth(u) * k + 0.001, 1.132 * smooth(u) * k + 0.001, { rot: (1 - smooth(u)) * 7 }); } P(5, ENG(2), "en2", O3(0.05, 0.1, -2.2), stand(ex<Expr>(t, [0, "nervous"], [75.5, "shock"]), { wave: wv(0, 11), headTilt: ht(0, 7, 8) })); for (let k = 0; k < 14; k++) { const t0 = 74.9 + 0.1 * k, w = clamp01((t - t0) / 0.32); if (w > 0) { const sd = k % 2 ? 1 : -1; card(out, "mny", 200, 200, moneyD, O3(lerp(sd * 1.3, sd * (0.1 + 0.16 * (k % 4)), w), lerp(1.5, 1.12 + 0.13 * Math.floor(k / 5), w) + 0.5 * Math.sin(w * Math.PI), -1.04 + 0.01 * k), 0.24, 0.24, { rot: 4 * w }); } } [[-1.25, -0.2, 0], [1.25, -0.25, 1], [-0.55, 0.2, 4], [0.62, 0.25, 3], [-1.9, 0.6, 7], [1.95, 0.6, 5]].forEach(([x, z, k]) => { if (t < 74.6 && Math.abs(x) < 1) return; P(100 + k, k % 3 === 1 ? LADY(k) : MAN(k), `fk${k}`, O3(x * 1.05, 0.12 * Math.abs(Math.sin(t * 7 + k)), z - 0.5), stand("grin", { facing: x < 0 ? 1 : -1, look: x < 0 ? 0.5 : -0.5, wave: wv(k, 9), headTilt: ht(k) })); if (k % 2) held("tkc", 320, 160, tickD, O3(x * 1.05, 0, z - 0.5), 0.36, 1.6, 0.12, 0.36, { rot: q(0.2 * Math.sin(t * 8 + k), 10) }); }); break; }
    case 33: { // his job back
      const sh = q(0.62 + 0.1 * Math.sin(t * 13), 8); P(80, BOSS, "bos", O3(0.62, 0, -1.4), stand(ex<Expr>(t, [0, "smile_closed"], [77.5, "grin"]), { facing: -1, look: -0.6, wave: t < 77.6 ? 0.9 : sh, headTilt: ht(1, 5, 5) })); const hatOn = t > 77.55; P(1, hatOn ? CR : { ...CR, hat: "hair" }, hatOn ? "cr" : "crh", O3(-0.55, 0, -1.3), stand(ex<Expr>(t, [0, "sad"], [76.9, "shock"], [77.6, "laugh"]), { facing: 1, look: 0.6, wave: hatOn ? wv(0, 10) : 0.45, headTilt: ht(0, 7, 7) })); if (!hatOn) { const u = glide01((t - 77.0) / 0.5); card(out, "htC", 340, 200, hatD("#f0e0b4"), O3(lerp(0.3, -0.55, u), lerp(1.55, 2.12, u) + 0.35 * Math.sin(u * Math.PI), -1.1), 0.6, 0.353); } if (t > 77.6) for (let k = 0; k < 5; k++) { const u = (((t * 1.1 + k * 0.21) % 1) + 1) % 1, a = Math.sin(u * Math.PI) * 0.2; if (a > 0.03) card(out, "star", 160, 160, starD, O3([-1.1, -0.1, -0.9, 0.0, -0.5][k], [2.3, 2.35, 1.9, 1.9, 2.6][k], -1.0), a, a, { rot: u }); } break; }
    case 34: { // until he retired
      table(O3(0, 0, -0.95), DESK); P(1, CROLD, "cro", O3(0, 0.1, -1.7), stand(ex<Expr>(t, [0, "smile_closed"], [79.4, "smile"]), { wave: t > 79.1 ? 0.93 : undefined, headTilt: ht(0, 4, 2.4) })); held("wat", 300, 300, watchD, O3(0, 0.1, -1.7), 0.46, t > 79.1 ? 1.36 : 0.9, 0.14, 0.32, { rot: q(0.14 * Math.sin(t * 4), 14) }); for (const [k, x] of [[0, -0.8], [1, 0.8]] as const) card(out, "toy" + k, 420, 240, toyD(k ? "#3f8a50" : "#c23a34", k ? "#c23a34" : "#3f7a4a"), O3(x, 1.0, -0.8), k ? -0.48 : 0.48, 0.274); motes(8, 0, 2.6, -1.0, 2.6); break; }
    case 35: { // one day
      const u = t - TT.T_LAST, a = u < 0 ? 0.02 * Math.sin(t * 5) : u < 0.3 ? -1.5 * (u / 0.3) ** 2 : 0; void a; const tilt = t < 81.2 ? 0.015 * Math.sin(t * 4) : t < TT.T_LAST ? 0.09 * glide01((t - 81.2) / 0.3) + 0.01 * Math.sin(t * 9) : 0.09 + 0.09 * (1 - Math.exp(-u * 6)) + 0.03 * Math.sin(u * 14) * Math.exp(-u * 3); veh("bsign", "", O3(0, 0, -12.4), 0, { roll: -tilt }); dust("en", O3(2.2, 0, -11.6), TT.T_LAST, 1.4, 1.0); { const v = t - 80.2; card(out, "tmb", 300, 300, tumbD, O3(5.4 - 2.6 * v, 0.42 + 0.35 * Math.abs(Math.sin(v * 3.6)), -8.8 + 3.0), 0.9, 0.9, { rot: 3.4 * v }); } for (const [x, z, k] of [[-2.6, -9.6, 0], [2.9, -10.4, 1], [-1.2, -6.0, 2]] as const) card(out, "pap" + k, 300, 200, (p) => { p.poly([[20, 60], [240, 20], [280, 140], [60, 180]], "#f8ecc8", 9); p.stroke([[70, 90], [220, 62]], 10, RED); p.stroke([[80, 126], [230, 98]], 7, "#a89a8a"); }, O3(x + 0.2 * Math.sin(t * 2 + k), 0.12, z), 0.5, 0.33, { rot: 0.1 * Math.sin(t * 3 + k) }); { const by = t > 81.6 && t < 82.2 ? 0.5 * Math.sin((t - 81.6) * 5) : 0; card(out, "crow", 200, 170, (p) => { p.ell(100, 90, 56, 40, "#3a3440", 9); p.ell(150, 54, 26, 24, "#3a3440", 8); p.poly([[172, 48], [198, 58], [172, 66]], "#e0b048", 6); p.ell(156, 50, 5, 5, "#fff", 0); p.poly([[50, 80], [6, 110], [56, 110]], "#3a3440", 8); p.stroke([[90, 128], [90, 160]], 7, "#e0b048"); p.stroke([[112, 128], [112, 160]], 7, "#e0b048"); }, O3(-0.9 + 0.2 * by, 5.68 + by, -12.2), 0.6, 0.51); } flyers(3, 12, -34, 3, 8); break; }
  }
  return out;
};
