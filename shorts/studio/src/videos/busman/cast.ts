// The runaway bus: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { drawArm as armPen, elbow, Pose } from "./hands";
import { drawMax, drawHead, wheelHands, wheelD, capD, hk, MaxO, SITY, SOLE } from "./driver";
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
  scale?: number; sy?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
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
const light2D = (_cam: CamInfo, mirror: boolean) => (mirror ? -3 : -1) * (Math.PI / 4); // one light for the whole film: upper right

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
  {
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
import { BUS } from "./world_sets";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; sz?: number; lights?: boolean };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number; sy?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll; if (g.sy !== undefined) pl.sy = g.sy;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = <E extends string = Expr>(t: number, ...steps: [number, E][]): E => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
const stand = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "stand", expr, ...extra });

// ---- drawings ----
const INKC = "#1e1226";
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC, font = "sans-serif", maxW = 0) => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  const room = maxW || 2 * Math.min(x, g.canvas.width - x) - 90;
  g.font = `bold ${px}px ${font}`; const w = g.measureText(text).width;
  if (w > room) g.font = `bold ${Math.floor(px * room / w)}px ${font}`;
  g.fillText(text, x, y);
};
const { Rm, at3 } = TT;
type P2 = [number, number];
const SK = ["#fff1dd", "#ffe3c6", "#c98d62", "#f7d9b8"];
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  // one flat cloud: every bubble in a single fill, no see-through overlaps
  g.fillStyle = `rgba(${c},${(a * 0.8).toFixed(3)})`; g.beginPath(); for (let i = 0; i < 7; i++) { const x = 200 + 95 * Math.sin(seed * 3 + i * 1.9), y = 150 + 50 * Math.cos(seed * 2 + i * 2.3), r = 62 + 26 * Math.sin(i * 1.3 + seed); g.moveTo(x + r, y); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); } g.fill();
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a9d0fa", 7); };
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC, font = "serif", w = 0) => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; const tw = g.measureText(s).width; if (w && tw > w) g.font = `bold ${Math.floor((px * w) / tw)}px ${font}`; g.fillText(s, x, y); };
const g3 = (p: Pen, f: () => void) => { p.g.save(); f(); p.g.restore(); };
const starP = (p: Pen, x: number, y: number, r0: number, r1: number, n: number, c: string, lw: number, rot = 0) => { const P: P2[] = []; for (let i = 0; i < 2 * n; i++) { const a = (i * Math.PI) / n + rot, r = i % 2 ? r0 : r1; P.push([x + r * Math.cos(a), y + r * Math.sin(a) * 0.94]); } p.poly(P, c, lw); };
const smack = (p: Pen) => { starP(p, 200, 200, 108, 186, 10, "#ffc81a", 13); starP(p, 200, 200, 60, 112, 10, "#fff3de", 0, 0.1); };
const starD = (p: Pen) => { p.poly([[80, 6], [94, 64], [154, 80], [94, 96], [80, 154], [66, 96], [6, 80], [66, 64]], "#fff3de", 0); };
// ---------------- the wardrobe (eight colours: ink, cream, navy, red, yellow, bus green, brown, grey-violet) ----------------
const O = (o: Partial<Outfit>): Outfit => ({ jacket: "#7a7098", pants: "#4e4372", boots: "#1e1226", buttons: "#ffc81a", skin: SK[0], ...o });
const GRAN = O({ jacket: "#a4532c", dress: "#a4532c", pants: "#a4532c", hat: "ladyhat", cap: "#2b3a78", hair: "#a89fc0", belt: "#fff3de", buttons: "#fff3de", skin: SK[0], build: "stout" });
const SUIT = O({ cut: "suit", shirt: "#fff3de", tie: "#d9352c", jacket: "#7a7098", hat: "fedora", cap: "#4e4372", hair: "#1e1226", buttons: "#1e1226", skin: SK[1] });
const WORK = O({ cut: "overall", jacket: "#4f62a8", pants: "#4f62a8", hat: "cap", cap: "#a4532c", hair: "#1e1226", skin: SK[2] });
const LADY = O({ jacket: "#d9352c", dress: "#d9352c", pants: "#d9352c", hat: "ladyhat", cap: "#ffc81a", hair: "#6e3426", belt: "#fff3de", buttons: "#fff3de", skin: SK[2] });
const YARD = O({ cut: "braces", shirt: "#fff3de", jacket: "#fff3de", tie: "#3f8f6a", pants: "#a4532c", hat: "cap", cap: "#3f8f6a", hair: "#a89fc0", moustache: "#a89fc0", build: "stout" });
const COP = O({ cut: "uniform", jacket: "#2b3a78", pants: "#1b2754", hat: "copcap", cap: "#1b2754", hair: "#a4532c", moustache: "#a4532c", belt: "#1e1226", build: "stout" });
const SAIL = O({ cut: "sweater", shirt: "#fff3de", jacket: "#2b3a78", tie: "#d9352c", pants: "#2b3a78", hat: "beret", cap: "#fff3de", hair: "#d9803c", buttons: "#2b3a78", skin: SK[0] });
const DET1 = O({ cut: "suit", shirt: "#fff3de", tie: "#1e1226", jacket: "#c98a5c", pants: "#6e3426", hat: "fedora", cap: "#a4532c", hair: "#1e1226", buttons: "#1e1226", belt: "#6e3426", skin: SK[0] });
const DET2 = O({ cut: "suit", shirt: "#fff3de", tie: "#d9352c", jacket: "#7a7098", pants: "#4e4372", hat: "fedora", cap: "#4e4372", hair: "#6e3426", moustache: "#6e3426", buttons: "#1e1226", skin: SK[3], build: "stout" });
const MECH = O({ cut: "overall", jacket: "#d9803c", pants: "#d9803c", hat: "cap", cap: "#d9352c", hair: "#1e1226", moustache: "#1e1226", skin: SK[2] });
const BOSS = O({ cut: "suit", shirt: "#fff3de", tie: "#d9352c", jacket: "#4e4372", pants: "#372c52", hat: "vanb", hair: "#a89fc0", moustache: "#a89fc0", skin: SK[0], build: "stout" });
const JUDGE = O({ cut: "uniform", jacket: "#2a2038", pants: "#1e1226", hat: "vanb", hair: "#e6dcf0", beard: "#e6dcf0", buttons: "#4e4372", skin: SK[1], build: "stout" });
const CLERK = O({ cut: "vest", shirt: "#fff3de", tie: "#3f8f6a", jacket: "#2b3a78", hat: "cap", cap: "#3f8f6a", hair: "#6e3426", skin: SK[1] });
const COOK = O({ cut: "shirt", shirt: "#fff3de", jacket: "#fff3de", tie: "#d9352c", pants: "#7a7098", hat: "mobcap", cap: "#fff3de", hair: "#c4501f", skin: SK[3] });
const BUSD = (k: number) => O({ cut: "uniform", jacket: "#4f62a8", pants: "#4e4372", hat: "copcap", cap: "#4f62a8", hair: ["#1e1226", "#6e3426", "#a89fc0", "#d9803c"][k], moustache: k === 1 ? "#6e3426" : undefined, skin: SK[(k * 2 + 1) % 4], build: k === 2 ? "stout" : "adult" });
const GIRL = (k: number) => O({ jacket: ["#d9352c", "#3f8f6a", "#4f62a8"][k], dress: ["#d9352c", "#3f8f6a", "#4f62a8"][k], pants: "#fff3de", hat: "braids", cap: ["#ffc81a", "#fff3de", "#d9352c"][k], hair: ["#6e3426", "#d9803c", "#1e1226"][k], belt: "#fff3de", buttons: "#fff3de", skin: SK[[0, 3, 2][k]] });
const PRESS = O({ cut: "suit", shirt: "#fff3de", tie: "#3f8f6a", jacket: "#a4532c", pants: "#6e3426", hat: "fedora", cap: "#6e3426", hair: "#1e1226", buttons: "#1e1226", skin: SK[2] });

// ---------------- props ----------------
const coinD = (k: number) => (p: Pen) => { const w = Math.max(5, 44 * Math.abs(Math.cos(k * 0.785))); p.ell(60, 60, w, 44, "#e6dcf0", 11); if (w > 24) p.ell(60, 60, w * 0.6, 27, "#c8c0da", 5); };
const telD = (big: boolean) => (p: Pen) => { p.poly([[16, 16], [584, 16], [584, 404], [16, 404]], "#ffe48a", 17); p.poly([[16, 16], [584, 16], [584, 92], [16, 92]], "#d9352c", 11); word1(p, "TELEGRAM", 300, 58, 60, "#fff3de", "sans-serif", 420); if (big) { word1(p, "NEED", 172, 212, 92, INKC, "sans-serif", 240); word1(p, "$50", 430, 214, 126, "#d9352c", "sans-serif", 230); word1(p, "HOLLYWOOD, FLA.", 300, 336, 54, INKC, "sans-serif", 480); } else for (let i = 0; i < 4; i++) p.stroke([[70, 156 + i * 58], [i === 3 ? 330 : 520, 156 + i * 58]], 14, "#a4532c"); };
const chargeD = (h: 0 | 1 | 2) => (p: Pen) => { const g = p.g; g.save(); const Z: P2[] = [[250, 14], [276, 90], [236, 170], [270, 250], [232, 330], [262, 420], [244, 586]]; if (h) { g.beginPath(); (h === 1 ? [[0, 0], ...Z, [0, 600]] : [[500, 0], ...Z, [500, 600]]).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip(); } p.poly([[16, 16], [484, 16], [484, 584], [16, 584]], "#fff3de", 16); word1(p, "CHARGE", 250, 96, 92, "#d9352c", "sans-serif", 400); word1(p, "ONE STOLEN", 250, 210, 58, INKC, "sans-serif", 400); word1(p, "BUS", 250, 320, 150, INKC, "sans-serif", 400); for (let i = 0; i < 3; i++) p.stroke([[70, 430 + i * 50], [i === 2 ? 260 : 430, 430 + i * 50]], 9, "#a89fc0"); g.restore(); if (h) p.stroke(Z, 10, INKC); };
const bookD = (signed = true) => (p: Pen) => { p.poly([[14, 20], [206, 20], [206, 216], [14, 216]], "#d9352c", 13); p.poly([[34, 34], [194, 34], [194, 202], [34, 202]], "#fff3de", 6); if (signed) p.stroke([[58, 150], [84, 96], [100, 150], [124, 104], [142, 146], [172, 124]], 9, "#2b3a78"); };
const flamD = (k: number, leg: number) => (p: Pen) => { const b = 8 * Math.sin((k / 8) * Math.PI * 2); p.stroke([[190, 330], [190, 560]], 22, INKC); p.stroke([[190, 330], [190, 552]], 9, "#f2828a"); if (leg) { p.stroke([[232, 330], [276, 420], [226, 452]], 22, INKC); p.stroke([[232, 330], [276, 420], [226, 452]], 9, "#f2828a"); } else { p.stroke([[232, 330], [240, 560]], 22, INKC); p.stroke([[232, 330], [240, 552]], 9, "#f2828a"); } p.ell(220, 288, 112, 68, "#f7a0a8", 14); p.poly([[210, 262], [330, 250], [356, 292], [270, 330]], "#e8717c", 10); const N: P2[] = []; for (let i = 0; i <= 16; i++) { const u = i / 16; N.push([140 - 58 * Math.sin(u * Math.PI) + 10 * u, 270 - 200 * u + b * u]); } p.stroke(N, 54, INKC); p.stroke(N, 29, "#f7a0a8"); p.ell(154, 62 + b, 38, 32, "#f7a0a8", 12); p.poly([[122, 60 + b], [78, 76 + b], [84, 108 + b], [128, 86 + b]], "#fff3de", 10); p.poly([[80, 82 + b], [84, 110 + b], [104, 98 + b]], INKC, 0); p.dot(150, 56 + b, 7); };
const pigD = (w: number) => (p: Pen) => { p.poly([[40, 120], [150, 96], [220, 120], [140, 168]], "#a89fc0", 12); const y = [-70, -10, 50][w]; p.poly([[104, 120], [150, 116 + y], [196, 110 + y * 1.1], [176, 138]], "#7a7098", 11); p.ell(224, 100, 28, 26, "#a89fc0", 11); p.poly([[248, 94], [276, 104], [248, 112]], "#ffc81a", 7); p.dot(230, 96, 5); };
const mothD = (w: number) => (p: Pen) => { const s = w ? 1 : 0.45; for (const d of [-1, 1]) { p.ell(80 + d * 34 * s, 66, 32 * s, 40, "#c8c0da", 10); p.ell(80 + d * 24 * s, 108, 20 * s, 24, "#a89fc0", 9); } p.stroke([[80, 46], [80, 126]], 17); };
const flashD = (p: Pen) => { starP(p, 200, 200, 60, 190, 8, "#ffffff", 0); };
const camD = (p: Pen) => { p.ell(160, 60, 54, 54, "#c8c0da", 13); p.ell(160, 60, 20, 20, "#fff3de", 6); p.poly([[30, 84], [210, 84], [210, 220], [30, 220]], "#372c52", 14); p.ell(110, 152, 48, 48, "#c8c0da", 12); p.ell(110, 152, 26, 26, "#4e6aa8", 8); };
const mapE = (u: number) => (p: Pen) => { const g = p.g; p.poly([[14, 14], [1186, 14], [1186, 1486], [14, 1486]], "#a4532c", 24); p.poly([[52, 52], [1148, 52], [1148, 1448], [52, 1448]], "#a9d0fa", 9); g.save(); g.beginPath(); g.rect(57, 57, 1086, 1386); g.clip(); p.poly([[20, 20], [1010, 20], [960, 150], [830, 200], [760, 260], [700, 330], [690, 420], [640, 500], [660, 580], [600, 690], [520, 780], [450, 860], [440, 950], [500, 1090], [540, 1230], [520, 1330], [470, 1340], [400, 1210], [380, 1060], [320, 960], [200, 950], [20, 980]], "#8cc07a", 16); p.poly([[20, 20], [500, 20], [480, 300], [420, 560], [330, 760], [200, 860], [20, 880]], "#7db35a", 0); for (const [a, b] of [[[500, 200], [330, 700]], [[600, 160], [430, 640]]] as [P2, P2][]) for (let i = 0; i < 6; i++) { const x = lerp(a[0], b[0], i / 5), y = lerp(a[1], b[1], i / 5); p.poly([[x - 34, y + 24], [x, y - 34], [x + 34, y + 24]], "#5f9e52", 8); }
  const R: P2[] = [[744, 240], [690, 300], [640, 400], [590, 500], [580, 600], [500, 720], [420, 830], [396, 950], [440, 1080], [488, 1200], [506, 1300]], n = u * (R.length - 1), P: P2[] = []; for (let i = 0; i <= n; i++) P.push(R[i]); const k = Math.floor(n), fr = n - k, tip: P2 = k < R.length - 1 ? [lerp(R[k][0], R[k + 1][0], fr), lerp(R[k][1], R[k + 1][1], fr)] : R[R.length - 1]; P.push(tip); if (P.length > 1) { p.stroke(P, 44, INKC); p.stroke(P, 24, "#d9352c"); } for (const [x, y] of [R[0], R[R.length - 1]]) p.ell(x, y, 26, 26, "#ffc81a", 11); word1(p, "NEW YORK", 950, 300, 78, INKC, "sans-serif", 340); word1(p, "FLORIDA", 780, 1290, 92, "#d9352c", "sans-serif", 400); g.restore();
  g.save(); g.translate(tip[0], tip[1] - 34); g.scale(1.7, 1.7); p.poly([[-54, -40], [54, -40], [58, 22], [-58, 22]], "#3f8f6a", 8); p.poly([[-50, -40], [50, -40], [52, -8], [-52, -8]], "#fff3de", 5); for (let i = 0; i < 4; i++) p.poly([[-44 + i * 23, -32], [-28 + i * 23, -32], [-28 + i * 23, -14], [-44 + i * 23, -14]], "#4e6aa8", 4); for (const x of [-32, 32]) p.ell(x, 24, 13, 13, "#1e1226", 4); g.restore(); };
const plateD = (k: number) => (p: Pen) => { p.ell(160, 80, 146, 42, "#fff3de", 13); p.ell(160, 74, 100, 24, "#e6dcf0", 5); if (k > 0) { p.ell(126, 62, 44 * k + 10, 20, "#fff8ec", 9); p.ell(126, 56, 18, 10, "#ffc81a", 5); } p.stroke([[190, 66], [236, 58]], 24, INKC); p.stroke([[190, 66], [236, 58]], 11, "#d9352c"); };
const fingD = (p: Pen) => { for (let i = 0; i < 4; i++) { p.stroke([[34, 30 + i * 34], [86, 30 + i * 34]], 40, INKC); } for (let i = 0; i < 4; i++) p.stroke([[34, 30 + i * 34], [86, 30 + i * 34]], 23, "#fff3de"); };
const newsD = (p: Pen) => { p.poly([[14, 20], [300, 14], [306, 226], [20, 232]], "#fff3de", 13); word1(p, "NEWS", 160, 60, 60, INKC, "serif", 240); p.poly([[40, 100], [146, 98], [148, 196], [42, 198]], "#a89fc0", 6); for (let i = 0; i < 4; i++) p.stroke([[170, 108 + i * 27], [278, 106 + i * 27]], 7, "#7a7098"); };
const hat1D = (c: string) => (p: Pen) => { p.ell(120, 120, 104, 26, c, 13); p.poly([[62, 116], [72, 46], [120, 32], [168, 46], [178, 116]], c, 13); p.stroke([[66, 98], [174, 98]], 14, INKC); };
const flagD = (w: number) => (p: Pen) => { p.stroke([[24, 16], [24, 290]], 15, INKC); p.poly([[24, 20], [110, 34 + w], [200, 20 - w], [200, 120 - w], [110, 134 + w], [24, 120]], "#d9352c", 11); };
const penD = (p: Pen) => { p.stroke([[20, 120], [100, 20]], 26, INKC); p.stroke([[26, 112], [98, 22]], 12, "#ffc81a"); };
const tickD = (p: Pen) => { p.poly([[10, 10], [210, 10], [210, 110], [10, 110]], "#ffe48a", 11); word1(p, "TRANSFER", 110, 62, 40, "#d9352c", "sans-serif", 170); };
const bagD = (p: Pen) => { p.poly([[40, 60], [150, 30], [190, 90], [196, 300], [150, 344], [50, 340], [20, 280], [24, 120]], "#fff3de", 15); p.poly([[40, 60], [70, 14], [128, 8], [150, 30], [120, 62], [74, 70]], "#e6dcf0", 11); p.stroke([[44, 78], [152, 52]], 13, "#d9352c"); p.stroke([[60, 210], [160, 200]], 9, "#7a7098"); };
const boxD = (p: Pen) => { p.stroke([[90, 60], [90, 26], [210, 26], [210, 60]], 17); p.poly([[20, 60], [280, 60], [280, 190], [20, 190]], "#d9352c", 15); p.stroke([[20, 104], [280, 104]], 8); p.poly([[132, 92], [168, 92], [168, 122], [132, 122]], "#ffc81a", 8); };
const hatcD = (k: number) => (p: Pen) => { p.g.translate(20, 170); p.g.scale(0.9, -1); p.g.translate(-120, -100); capD(p, 0); p.g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < Math.min(7, k); i++) { p.g.save(); p.g.translate(110 + i * 26, 90); p.g.rotate(-0.6 + i * 0.2); p.poly([[-20, -64], [20, -64], [20, 40], [-20, 40]], "#5f9e52", 8); p.ell(0, -20, 9, 12, "#fff3de", 4); p.g.restore(); } p.poly([[30, 104], [310, 104], [280, 196], [230, 222], [110, 222], [60, 196]], "#4f62a8", 14); p.stroke([[32, 118], [308, 118]], 15, "#2b3a78"); };
const leafD = (k: number) => (p: Pen) => p.poly([[8, 30], [30, 8], [52, 30], [30, 52]], ["#d9803c", "#ffc81a", "#a4532c"][k], 7);
const boardD = (p: Pen) => { p.g.translate(0, 130); p.stroke([[150, -120], [150, 120]], 15); p.stroke([[850, -120], [850, 120]], 15); p.poly([[24, 100], [976, 100], [976, 400], [24, 400]], "#fff3de", 24); p.stroke([[60, 136], [940, 136], [940, 364], [60, 364], [60, 136]], 11, "#d9352c"); word1(p, "FLORIDA", 500, 256, 200, "#d9352c", "sans-serif", 800); };
const roadsignD = (p: Pen) => { p.stroke([[300, 250], [300, 700]], 40, INKC); p.stroke([[300, 250], [300, 700]], 18, "#6e3426"); p.poly([[20, 40], [500, 40], [584, 150], [500, 260], [20, 260]], "#ffc81a", 22); word1(p, "FLORIDA", 270, 154, 110, INKC, "sans-serif", 420); };
/** a sheep: walk phase, look -1..1, chewing */
const sheepD = (ph: number, lk: number, chew: number, wow: boolean) => (p: Pen) => { for (const [x, d] of [[190, 0], [250, 0.5], [380, 0.5], [440, 0]] as const) { const s = 24 * Math.sin((ph + d) * Math.PI * 2); p.stroke([[x, 330], [x + s, 440]], 34, INKC); p.stroke([[x, 330], [x + s, 420]], 14, "#4e4372"); } const B: P2[] = [[150, 250], [200, 176], [290, 150], [390, 168], [470, 230], [480, 300], [420, 352], [320, 366], [220, 354], [156, 314]]; for (const [x, y] of B) p.ell(x, y, 66, 58, "#fff3de", 15); for (const [x, y] of B) p.ell(x, y, 58, 50, "#fff3de", 0); p.ell(315, 260, 150, 90, "#fff3de", 0); p.stroke([[330, 300], [360, 320], [400, 308]], 8, "#c8c0da"); const hx = 110 + lk * 16, hy = 216 + 4 * chew; for (const s of [-1, 1]) p.ell(hx + s * 72, hy - 20, 34, 17, "#4e4372", 11); p.ell(hx, hy, 62, 78, "#4e4372", 14); p.ell(hx, hy - 66, 54, 34, "#fff3de", 11); for (const s of [-1, 1]) { p.ell(hx + s * 24, hy - 12, wow ? 22 : 17, wow ? 24 : 18, "#ffffff", 6); p.dot(hx + s * 24 + lk * 8, hy - 10, wow ? 5 : 8); } if (wow) p.ell(hx, hy + 44, 14, 18, "#6a1a30", 6); else p.stroke([[hx - 18, hy + 38 + 5 * chew], [hx + 6, hy + 44 - 5 * chew], [hx + 20, hy + 36]], 7, "#fff3de"); };
const gullD = (w: number) => (p: Pen) => { const y = [-74, -20, 46, -20][w]; p.poly([[200, 120], [120, 104 + y], [20, 96 + y * 1.1], [110, 138 + y * 0.6], [190, 160]], "#c8c0da", 12); p.poly([[220, 120], [300, 104 + y], [390, 96 + y * 1.1], [300, 138 + y * 0.6], [230, 160]], "#ffffff", 12); p.ell(210, 146, 62, 27, "#ffffff", 12); p.poly([[268, 138], [306, 150], [266, 158]], "#ffc81a", 8); p.dot(254, 140, 5); };
const crowdD = (k: number, s: number) => (p: Pen) => { const CO = ["#d9352c", "#2b3a78", "#ffc81a", "#a9d0fa", "#5f9e52", "#fff3de", "#a4532c"], HT = ["#6e3426", "#1e1226", "#a4532c", "#fff3de", "#4e4372"]; for (let i = 0; i < 9; i++) { const x = 90 + i * 128 + 16 * Math.sin(i * 7 + s * 3), y = 250 + 22 * Math.sin(i * 5.1 + s) - 26 * Math.abs(Math.sin((k / 8 + i * 0.37) * Math.PI)), c = CO[(i * 3 + s) % 7], up = (i + s) % 2 === 0, w = 26 * Math.sin((k / 8 + i * 0.31) * Math.PI * 2); if (up) { const h: P2 = [x + 62 + w, y - 130]; p.stroke([[x + 34, y + 96], [x + 66, y + 10], h], 46, INKC); p.stroke([[x + 34, y + 96], [x + 66, y + 10], h], 24, c); p.ell(h[0], h[1], 22, 22, SK[i % 4], 9); if (i % 4 === 0) { p.stroke([h, [h[0] + 8, h[1] - 96]], 9); p.poly([[h[0] + 8, h[1] - 96], [h[0] + 82, h[1] - 84 + w * 0.4], [h[0] + 8, h[1] - 48]], "#d9352c", 9); } } p.poly([[x - 66, 470], [x - 58, y + 104], [x - 30, y + 72], [x + 30, y + 72], [x + 58, y + 104], [x + 66, 470]], c, 14); p.ell(x, y + 12, 52, 56, SK[(i * 5 + s) % 4], 13); if (i % 3) { p.poly([[x - 74, y - 18], [x + 74, y - 18], [x + 66, y - 4], [x - 66, y - 4]], HT[(i + s) % 5], 10); p.poly([[x - 44, y - 18], [x - 38, y - 62], [x + 38, y - 62], [x + 44, y - 18]], HT[(i + s) % 5], 11); } else p.poly([[x - 54, y + 6], [x - 50, y - 40], [x, y - 58], [x + 50, y - 40], [x + 54, y + 6], [x + 30, y - 18], [x - 30, y - 18]], HT[(i + s) % 5], 10); for (const q2 of [-1, 1]) p.dot(x + q2 * 18, y + 10, 6); if ((i + (k >> 1)) % 3) { p.ell(x, y + 36, 14, 12, "#6a1a30", 6); } else p.stroke([[x - 14, y + 32], [x, y + 40], [x + 14, y + 32]], 7); } };
const cloudD = (s: number) => (p: Pen) => { for (const [o, c] of [[0, "#ffffff"]] as const) for (const [x, y, r] of [[120, 150, 74], [220, 110, 96], [330, 120, 88], [430, 156, 70], [280, 164, 100]]) p.ell(x + 8 * Math.sin(s * 2 + x), y, r + o, r * 0.72 + o, c, 0); };
const padD = (p: Pen) => { p.poly([[14, 14], [206, 14], [206, 286], [14, 286]], "#fff3de", 13); for (let i = 0; i < 6; i++) p.stroke([[44, 70 + i * 34], [i % 2 ? 140 : 176, 70 + i * 34]], 7, "#2b3a78"); p.stroke([[14, 34], [206, 34]], 20, "#d9352c"); };
void smack; void drop; void label; void starP;

type K3 = [number, V3];
/** smooth keyframes; a hop adds height in the middle of a move */
const kf = (t: number, K: K3[], hop = 0): V3 => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const u = smooth((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), a = K[i - 1][1], b = K[i][1], far = Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.05 ? 1 : 0; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + far * hop * Math.sin(Math.PI * u), lerp(a[2], b[2], u)]; } return K[K.length - 1][1]; };
const up = (a: V3, y: number): V3 => [a[0], a[1] + y, a[2]];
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
  const RK: Record<number, number> = { 10: 4, 18: 2, 22: 1, 23: 2, 29: 3, 32: 2, 33: 3, 36: 2, 37: 2 }, OX = s.set === "rooms" ? TT.ROOM_X[RK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y + (s.set === "road" || s.set === "florida" || s.set === "dc" ? 0.07 : 0), z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };

  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };



  const FW = { x: cam.right.z, z: -cam.right.x };
  const puff = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.9; if (u > 0 && u < 1) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.62; card(out, `pf${key}${q(u, 8)}${k}`, 400, 300, smokeDraw((k % 5) + 1, q(0.7 * (1 - u), 10), "214,188,150"), [at[0] + w * Math.sin(a) * (0.4 + u), at[1] + w * 0.25 * (0.3 + u), at[2] + 0.2 + 0.1 * k], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); } };
  const wv = (k: number, r = 8) => q(0.72 + 0.22 * Math.sin(t * r + k * 1.7), 6), ht = (k: number, a = 5, r = 5) => q(a * Math.sin(t * r + k * 1.3), 4);
  const bobY = (i: number, r = 9, a = 0.05) => a * Math.abs(Math.sin(t * r + i * 1.3));
  const man = (k: number, o: Outfit, key: string, x: number, z: number, fo: FrontOpts, y = 0, extra: Partial<Fig> = {}) => P(400 + k, o, key, O3(x, y, z), fo, extra);
  const smk = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.22; if (u > 0 && u < 1) card(out, "smack", 400, 400, smack, at, w * (0.6 + 0.6 * u), w * (0.6 + 0.6 * u), { rot: 0.3 * hh(w * 10, t0) }); };

  // ---- helpers of this story ----
  const table = (at: V3, spec: string, yaw = 0) => veh("table", spec, at, yaw);
  const trail = (n: number, at: V3, dx: number, w: number, c: string, z = 0.2, life = 0.9) => { for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1; card(out, `dw${c}${k % 3}${q(1 - u, 8)}`, 400, 300, smokeDraw((k % 3) + 1, q(0.6 * (1 - u), 10), c), [at[0] + dx * u, at[1] + 0.15 + 0.5 * w * u, at[2] + z * (k % 2 ? 1 : -1)], w * (0.5 + 1.1 * u), w * 0.75 * (0.5 + 1.1 * u), { soft: true }); } };
  const eye = (at: V3): [V3, V3] => { const f: V3 = [at[0] - cam.pos.x, at[1] - cam.pos.y, at[2] - cam.pos.z], l = Math.hypot(...f) || 1, n: V3 = [f[0] / l, f[1] / l, f[2] / l], r3 = cam.right; return [n, [r3.y * n[2] - r3.z * n[1], r3.z * n[0] - r3.x * n[2], r3.x * n[1] - r3.y * n[0]]]; };
  /** a card whose drawing runs from pixel (x0, y) to (x1, y), stretched between two points of the world */
  const span = (key: string, cw: number, ch: number, d: (p: Pen) => void, A: V3, B: V3, x0: number, x1: number, dn = 0, y0 = ch / 2) => { const m: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], [n, u3] = eye(m), v: V3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], dx = v[0] * cam.right.x + v[1] * cam.right.y + v[2] * cam.right.z, dy = v[0] * u3[0] + v[1] * u3[1] + v[2] * u3[2], L = Math.max(0.05, Math.hypot(dx, dy)), w = (L * cw) / (x1 - x0), rot = Math.atan2(dy, dx), ox = (cw / 2 - (x0 + x1) / 2) * (w / cw), oy = (y0 - ch / 2) * (w / cw), cs = Math.cos(rot), sn = Math.sin(rot), px = ox * cs - oy * sn, py = ox * sn + oy * cs; card(out, key, cw, ch, d, [m[0] + cam.right.x * px + u3[0] * py - n[0] * dn, m[1] + cam.right.y * px + u3[1] * py - n[1] * dn, m[2] + cam.right.z * px + u3[2] * py - n[2] * dn], w, (w * ch) / cw, { rot }); return L; };
  /** a whole arm between two points of the world: elbow by its real length, sleeve, cuff and a hand (hands.ts) */
  const arm2 = (A: V3, B: V3, o: { coat: string; skin?: string; cuff?: string; L?: number; w?: number; bend?: number; pose?: Pose; dir?: number; t?: number; dn?: number }) => {
    const m: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], [n, u3] = eye(m), pr = (P: V3): P2 => { const v = [P[0] - m[0], P[1] - m[1], P[2] - m[2]]; return [q(v[0] * cam.right.x + v[1] * cam.right.y + v[2] * cam.right.z, 200), q(v[0] * u3[0] + v[1] * u3[1] + v[2] * u3[2], 200)]; };
    const a = pr(A), b = pr(B), L = Math.max(o.L ?? 0.56, 1.004 * Math.hypot(a[0] - b[0], a[1] - b[1])), e1 = elbow(a, b, L, 1), e2 = elbow(a, b, L, -1), el = o.bend ? (o.bend > 0 ? e1 : e2) : e1[1] < e2[1] ? e1 : e2, SZ = Math.ceil((L + 0.5) * 20) / 20, W = 1000, k = W / SZ, X = (v: P2): P2 => [W / 2 + v[0] * k, W / 2 - v[1] * k], pose = o.pose ?? "fist", dir = o.dir === undefined ? undefined : q(o.dir, 30);
    card(out, `ar${o.coat}${pose}${a}${b}${SZ}${dir}${o.t ?? 1}${o.bend ?? 0}${L.toFixed(3)}`, W, W, (p) => armPen(p, X(a), X(el), X(b), { w: (o.w ?? 0.062) * k, lit: o.coat, skin: o.skin ?? SK[0], cuff: o.cuff, pose, dir, t: o.t }), [m[0] - n[0] * (o.dn ?? 0.1), m[1] - n[1] * (o.dn ?? 0.1), m[2] - n[2] * (o.dn ?? 0.1)], SZ, SZ);
  };
  const limb = (A: V3, B: V3, coat: string, _bend = 1, dn = 0.1, o: { pose?: Pose; dir?: number; bend?: number; t?: number } = {}) => arm2(A, B, { coat, dn, ...o });
  const f = Math.round(t * FPS);
  /** everybody is alive: chest and shoulders breathe, the weight goes from foot to foot, the head never holds still, and both hands always do
   *  something. L and R are the hands (left and right in the picture), in metres from the feet; arms are two straight pieces */
  type H2 = [number, number, Pose?, number?];
  /** one swing out and back; and a hand on its way between two places */
  const bump = (t0: number, d: number) => Math.sin(clamp01((t - t0) / d) * Math.PI), go2 = (t0: number, a: H2, b: H2, d = 0.28): H2 => { const u = (t - t0) / d; if (u <= 0) return a; const k = 1 - Math.exp(-4.5 * u) * Math.cos(u * 5); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), u > 0.4 ? b[2] : a[2], u > 0.4 ? b[3] : a[3]]; };
  /** what a face drifts through while it means the same thing */
  const MOOD: Partial<Record<Expr, Expr[]>> = { neutral: ["neutral", "smile", "whistle"], smile: ["smile", "grin", "smile_closed"], grin: ["grin", "laugh", "smile"], laugh: ["laugh", "grin"], tired: ["tired", "yawn", "tired", "stern"], stern: ["stern", "angry", "stern", "neutral"], nervous: ["nervous", "shock"], shock: ["shock", "shock", "nervous"], proud: ["proud", "grin"], angry: ["angry", "stern"] };
  /** everyone's own clock: a new beat about every 0.9 s, never the same moment as the neighbour. n = beat, u = seconds into it */
  const beat = (i: number) => { const d = 0.72 + 0.3 * hh(i, 41), c = t / d + 7 * hh(i, 42), n = Math.floor(c); return { n, u: (c - n) * d, d }; };
  const mood = (i: number, e: Expr) => { const m = MOOD[e]; return m ? m[Math.floor(hh(beat(i).n, i * 3 + 1) * m.length)] : e; };
  /** small business for an empty hand: scratch the head, fix the hat, wave, rub the chin, shrug, hand on hip */
  const BIZ: ((sd: number, w: number) => H2)[] = [(sd, w) => [sd * (0.3 + 0.03 * w), 1.58, "fist", sd > 0 ? -2.2 : -0.9], (sd, w) => [sd * 0.33, 1.5 + 0.04 * w, "fist", sd > 0 ? -2.6 : -0.5], (sd, w) => [sd * (0.4 + 0.08 * w), 1.52, "open"], (sd, w) => [sd * (0.07 + 0.02 * w), 1.24, "fist", -1.57], (sd, w) => [sd * 0.42, 1.12 + 0.04 * w, "open"], (sd) => [sd * 0.25, 0.92, "fist", 1.57]];
  const biz = (i: number, sd: number, h: H2): H2 => { const { n, u, d } = beat(i + (sd > 0 ? 0 : 50)), k = hh(n, i * 5 + sd + 2); if (k < 0.2) return h; const b = BIZ[Math.floor(((k - 0.2) / 0.8) * 5.99)](sd, Math.sin(t * 15)), on = 1 - Math.exp(-14 * u) * Math.cos(u * 11), off = glide01((u - d + 0.22) / 0.22), a = on * (1 - off); return [lerp(h[0], b[0], a), lerp(h[1], b[1], a), a > 0.4 ? b[2] : h[2], a > 0.4 ? b[3] : h[3]]; };
  const guy = (i: number, o: Outfit, key: string, x: number, y: number, z: number, e: Expr, L: H2, R: H2, g: { /** hands with nothing to do or hold: they find something */ free?: "L" | "R" | "LR"; sc?: number; look?: number; facing?: -1 | 0 | 1; tilt?: number; roll?: number; fo?: Partial<FrontOpts>; blob?: boolean; dn?: number; amp?: number; front?: boolean } = {}) => {
    const hop = g.free && beat(i).n % 2 ? 0.07 * bump(t - beat(i).u, 0.26) : 0, sc = g.sc ?? 1, at = O3(x + (g.free ? 0.03 * Math.sin(t * 2.3 + i) : 0), y + hop, z), am = g.amp ?? 1, zz = e === "sleep", { n, u } = beat(i), pop = zz ? 0 : Math.exp(-7 * u) * Math.sin(u * 20), roll = (g.roll ?? 0) + am * (0.036 * Math.sin(t * 2.3 + i * 2.1) + 0.02 * pop * (n % 2 ? 1 : -1)), sy = 1 + 0.02 * Math.sin(t * 3.4 + i * 1.7) - 0.05 * am * pop;
    if (g.free?.includes("L")) L = biz(i, -1, L); if (g.free?.includes("R")) R = biz(i, 1, R); e = mood(i, e);
    const wander = q(0.55 * Math.sin(Math.floor(t * 0.9 + i * 0.61) * 2.7 + i), 8);
    P(500 + i, o, key, at, { mode: "stand", expr: e, noArms: true, look: g.look !== undefined && hh(n, i + 60) < 0.7 ? g.look : wander, facing: g.facing ?? 0, headTilt: q((g.tilt ?? 0) + am * (6 * Math.sin(t * 2.6 + i * 1.3) + 5 * pop), 3), ...g.fo }, { scale: sc, roll, sy, blob: g.blob ?? y < 0.4 });
    const J = (dx: number, dy: number, dn = 0): V3 => { const X = (dx * Math.cos(-roll) - dy * Math.sin(roll)) * sc, Y = (dy * Math.cos(roll) + dx * Math.sin(roll)) * sy * sc; return near(at, X, Y, dn); }, w = o.build === "stout" ? 0.2 : 0.17, coat = o.cut === "vest" || o.cut === "braces" ? o.shirt ?? o.jacket : o.jacket;
    [L, R].forEach((h, k) => { const sd = k ? 1 : -1; limb(J(sd * w, 1.1), J(h[0] + 0.02 * Math.sin(t * 3.1 + i + k * 2), h[1] + 0.028 * Math.sin(t * 3.4 + i * 1.7 + k)), coat, 1, g.dn ?? 0.1, { pose: h[2] ?? "fist", dir: h[3], t: sd }); });
    return J;
  };
  const HANG = (sd: number): H2 => [sd * 0.3, 0.72, "fist", 1.57], CROSS: [H2, H2] = [[0.13, 0.95, "fist", 0.1], [-0.13, 1.0, "fist", 3.0]];
  /** Max: feet at (x, y, z); the hands are given in his own drawing (see pilot.ts) */
  const mx = (x: number, y: number, z: number, sc: number, o: MaxO, roll = 0) => { const S = o.mode === "sit" || o.mode === "rock" ? SITY : SOLE, k = SU * sc; out.places.push({ key: `mx${f}|${id}|${o.k ?? 0}`, draw: (p) => drawMax(p, f, o), x: O3(x, 0, 0)[0], y: O3(0, y, 0)[1] - (975 - S) * k, z: O3(0, 0, z)[2], scale: sc, roll, size: [1200, 2000, 2] }); if (y < 0.4 && S === SOLE) blob(out, ...O3(x, y, z), 1.05); return (X: number, Y: number, dn = 0.05): V3 => near(O3(x, y, z), (X - 300) * k, (S - Y) * k, dn); };
  /** the bus: body, wheels that turn, sign, door, and ONLY HEADS in the windows (they sit inside, the window cuts them off). Returns its own metres -> world */
  const bus = (x: number, y: number, z: number, yaw: number, o: { run?: number; pitch?: number; roll?: number; dest?: string; max?: "front" | "side" | null; hs?: number; hx?: number; hz?: number; tilt?: number; cap?: boolean; old?: boolean; riders?: [number, number, Outfit, string, Expr?][]; open?: boolean; dy?: number } = {}) => {
    const v = o.run ?? 0, bob = (v ? 0.028 * Math.sin(t * 13) + 0.016 * Math.sin(t * 7.3) : 0.006 * Math.sin(t * 16)) + (o.dy ?? 0), pitch = (o.pitch ?? 0) + (v ? 0.007 * Math.sin(t * 9) : 0), roll = (o.roll ?? 0) + (v ? 0.012 * Math.sin(t * 6.1) : 0.002 * Math.sin(t * 14));
    const at = O3(x, y + bob, z), g0 = O3(x, y, z), E = new THREE.Euler(pitch, yaw, roll, "YXZ"), Eg = new THREE.Euler(0, yaw, 0, "YXZ"), to = (p0: V3, e: THREE.Euler) => (a: number, b: number, c2: number): V3 => { const q2 = new THREE.Vector3(a, b, c2).applyEuler(e); return [p0[0] + q2.x, p0[1] + q2.y, p0[2] + q2.z]; }, W = to(at, E), Wg = to(g0, Eg);
    veh("bus", "", at, yaw, { pitch, roll }); for (const wz of BUS.wz) for (const sd of [-1, 1]) veh("wheel", "", Wg(sd * 1.23, 0.52, wz), yaw, { pitch: (v * t) / 0.52 }); veh("dest", o.dest ?? "BRONX", W(0, 2.6, BUS.Z1 + 0.065), yaw, { pitch, roll }); if (!o.open) veh("door", "", W(-BUS.X, 0, 0), yaw, { pitch, roll });
    for (const [k, [lx, lz, of, key, e]] of (o.riders ?? []).entries()) { const hz = 0.06 * Math.sin(t * 5 + k * 2), pp = W(lx, 0.29 + hz * 0.4, lz + hz); P(700 + k, of, key, pp, { mode: "stand", expr: mood(70 + k, e ?? "smile"), noArms: true, look: q(0.9 * Math.sin(Math.floor(t * 1.3 + k * 0.4) * 2.3 + k), 4), headTilt: q(9 * Math.sin(t * 3.4 + k * 1.9), 3) }, { scale: 0.88, blob: false }); }
    if (o.max) { const hw = o.hs ?? 1.32, c = W(o.hx ?? (o.max === "front" ? 0.47 : 0.8), 1.87 - (40 / 600) * hw, o.hz ?? 3.2); card(out, `hd${f}${o.cap}${o.old}${o.tilt ?? 0}`, 1200, 1120, (p) => { p.g.scale(2, 2); drawHead(p, f, { cap: o.cap, old: o.old, tilt: o.tilt }); }, c, hw, (hw * 560) / 600); }
    return W;
  };
  /** inside the bus: the driver at the wheel; steer turns the rim and his hands go with it */
  const drive = (o: Partial<MaxO> & { st?: number; free?: "L" | "R"; to?: P2; x?: number } = {}) => { const st = o.st ?? 0.16 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 5.3), [A, B] = wheelHands(st), j = 1.5 * Math.sin(t * 17); return mx(o.x ?? 0, 0.02 * Math.sin(t * 6.5), -0.3, 1.1, { mode: "sit", both: "wheel", steer: st, k: id, ...o, L: o.free === "L" ? o.to! : [A[0], A[1] + j], R: o.free === "R" ? o.to! : [B[0], B[1] + j] } as MaxO, 0.008 * Math.sin(t * 4)); };
  const flam = (i: number, x: number, z: number, w = 1.0, flip = false, y = 0) => { const k = Math.floor((t * 3 + i * 1.7) % 8), lg = Math.floor(t * 0.7 + i * 0.6) % 2; fx2(`flm${k}${lg}${flip}`, 420, 580, (p) => { if (flip) { p.g.translate(420, 0); p.g.scale(-1, 1); } flamD(k, lg)(p); }, O3(x, y + w * 0.69, z), w); if (y < 0.05) blob(out, ...O3(x, 0, z), 0.6); };
  const pigeons = (n: number, x: number, z: number, t0: number, sx = 1) => { for (let k = 0; k < n; k++) { const u = t - t0 - 0.07 * k, a = hh(k, 21) * 2 - 1; if (u < 0) fx2("pg0", 300, 200, pigD(0), O3(x + a * 1.3, 0.16 + 0.03 * Math.abs(Math.sin(t * 9 + k)), z + hh(k, 22) * 2), 0.4); else if (u < 2.4) fx2(`pg${Math.floor(t * 12 + k) % 3}`, 300, 200, pigD(Math.floor(t * 12 + k) % 3), O3(x + a * 1.3 + sx * a * u * 2.2, 0.2 + 2.3 * u + hh(k, 23) * u, z + hh(k, 22) * 2 + 0.6 * u), 0.42); } };
  const flashes = (n: number, x: number, y: number, z: number, w: number) => { for (let k = 0; k < n; k++) { const u = (t * 0.9 + hh(k, 31) * 3) % 1; if (u < 0.12) card(out, "flh", 400, 400, flashD, O3(x + (hh(k, 32) - 0.5) * w, y + 0.6 * hh(k, 33), z), 0.7 * (1 - u * 5), 0.7 * (1 - u * 5), { rot: k }); } };
  const confetti = (n: number, z0: number, dz: number, w = 7, h = 7) => { for (let k = 0; k < n; k++) { const u = (((t * (0.13 + 0.1 * hh(k, 1)) + hh(k, 2)) % 1) + 1) % 1, c = k % 5, sz = 0.11 + 0.05 * hh(k, 5); card(out, `cf${c}`, 40, 40, (p) => p.poly([[6, 12], [32, 6], [34, 28], [8, 34]], ["#fff3de", "#d9352c", "#ffc81a", "#3f8f6a", "#ffffff"][c], 0), O3((hh(k, 3) - 0.5) * w + 0.4 * Math.sin(t * 3 + k), h * (1 - u) + 0.1, z0 - dz * hh(k, 4)), sz, sz * Math.abs(Math.cos(t * 6 + k)) + 0.01, { rot: t * 3 + k }); } };
  const crowd = (i: number, x: number, z: number, sc2: number, yaw = 0, y = 0.18) => { const k = Math.floor(t * 10 + i * 3) % 8; card(out, `crd${k}${i % 5}`, 1200, 470, crowdD(k, i), O3(x, y + sc2 * 0.196, z), sc2, sc2 * 0.392, { yaw }); };
  const say = (a: number, r = 9) => a * Math.sin(t * r);
  const gulls = (n: number, x: number, y: number, z: number, w = 0.7, sp = 0.9) => { for (let k = 0; k < n; k++) { const u = t * sp * (0.7 + 0.5 * hh(k, 1)) + k * 2.1, X = x + (((u + hh(k, 2) * 9) % 9) - 4.5) * 1.1; card(out, `gu${Math.floor(t * 9 + k * 1.3) % 4}`, 420, 260, gullD(Math.floor(t * 9 + k * 1.3) % 4), O3(X, y + 0.9 * (hh(k, 3) - 0.5) + 0.2 * Math.sin(u * 2), z - 1.4 * k), w, w * 0.62); } };
  const sheep = (i: number, x: number, z: number, o: { y?: number; w?: number; run?: number; wow?: boolean; look?: number; flip?: boolean } = {}) => { const w = o.w ?? 1.15, ph = o.run ? q((t * o.run) % 1, 12) : 0, lk = q(o.look ?? 0.8 * Math.sin(Math.floor(t * 1.1 + i) * 2.2), 4), ch = q(Math.sin(t * 9 + i), 2), y = o.y ?? 0; const key = `shp${ph}${lk}${ch}${!!o.wow}${!!o.flip}`; fx2(key, 560, 460, (p) => { if (o.flip) { p.g.translate(560, 0); p.g.scale(-1, 1); } sheepD(ph, lk, ch, !!o.wow)(p); }, O3(x, y + w * 0.4 * (1 + 0.02 * Math.sin(t * 3 + i)), z), w); blob(out, ...O3(x, 0, z), 0.95); };
  const clouds = (n: number, y0: number, sp: number, w: number, x = 0, z = -14, c = 1) => { for (let k = 0; k < n; k++) { const u = (((t * sp * (0.7 + 0.5 * hh(k, 4)) + hh(k, 5)) % 1) + 1) % 1; card(out, `cl${k % 3}`, 560, 260, cloudD(k % 3), O3(x + (0.5 - u) * 34 * c, y0 + 7 * (hh(k, 6) - 0.5), z - 5 * hh(k, 7)), w * (0.6 + 0.8 * hh(k, 8)), w * 0.464 * (0.6 + 0.8 * hh(k, 8)), { soft: true }); } };
  const prints = (at: V3, w: number) => dust("pr", at, t, w);
  void prints; void hs; void run2; void trail; void sweat; void walker; void arm2; void puff; void smk; void motes; void side; void popF; void wv; void ht; void man; void bobY; void PH; void span; void tool; void ex; void FW; void glowAt; void table; void bend0; void kf; void up; void wall;
  switch (id) {
    case 1: { // the bus storms down the street at us, right past his own stop
      const z = TT.hookZ(t); bus(-1.6, 0, z, 0.03 * Math.sin(t * 1.7), { run: 9, max: "front", dest: "BRONX", riders: [[-0.5, 1.6, GRAN, "gran", "shock"], [0.55, 0.6, SUIT, "suit", "nervous"], [-0.55, -0.6, WORK, "work", "shock"]] }); trail(5, O3(-2.6, 0, z - 4), -0.8, 1.2, "214,206,226", -1.2, 0.7);
      const w = 0.12 * Math.sin(t * 12), pass = t > 3.4, jb = bump(3.45, 0.45); guy(1, LADY, "lady", -4.55 - 0.35 * glide01((t - 3.45) / 0.3), 0.18 + 0.22 * jb, -5.0, pass ? "shock" : "neutral", [-0.4, pass ? 1.5 : 1.45 + w, "open"], pass ? [0.4, 1.5 - w, "open"] : HANG(1), { look: 0.8, facing: 1, roll: pass ? 0.14 : 0 }); guy(2, SUIT, "suit", -5.2 - 0.3 * glide01((t - 3.5) / 0.3), 0.18 + 0.18 * bump(3.55, 0.4), -5.9, pass ? "angry" : "neutral", HANG(-1), [0.42, 1.5 + w, pass ? "fist" : "open"], { look: 0.8, facing: 1 }); pigeons(6, -2.6, -9, 3.1); pigeons(4, 1.6, -14, 1.2); break; }
    case 2: { // Florida: palms, flamingos, the same city bus
      const x = TT.roadX(2, t); bus(x, 0, -5.8, -Math.PI / 2, { run: 9, max: "side", dest: "BRONX", pitch: -0.03 * bump(4.7, 0.5) + 0.03 * bump(5.2, 0.4), dy: 0.16 * bump(4.72, 0.42) }); trail(6, O3(x + 3.6, 0, -4.6), 1.6, 1.2, "243,226,180", 0.5, 0.7); flam(0, x - 4.3 + 0.6 * (t - 4.5), 0.1, 0.62); flam(1, x - 1.5 + 0.5 * (t - 4.5), 0.0, 0.58, true); gulls(4, x - 2, 5.0, -9, 0.8); break; }
    case 3: { // his name
      const [, R] = hk(f, [[195, [0, 0], [456, 520]], [203, [0, 0], [404, 262]], [226, [0, 0], [470, 470]], [238, [0, 0], wheelHands(0)[1]]]); if (f < 238) drive({ free: "R", to: R, rp: f < 226 ? "point" : "open", rd: f < 226 ? -2.5 : undefined }); else drive(); guy(4, WORK, "work", 0.62, 0, -3.9, "tired", [-0.1, 0.9], [0.12, 0.9], { free: "LR" }); break; }
    case 4: { // seventeen years on the same street
      const z = -25 + 6.4 * (t - 8.2); bus(-2.6, 0, z, 0, { run: 7, max: "front", riders: [[-0.5, 1.4, GRAN, "gran"], [0.5, 0.3, SUIT, "suit"]] }); trail(4, O3(-3.2, 0, z - 4.6), -0.5, 1.1, "214,206,226", -1, 0.8); veh("car", "#d9352c", O3(2.7, 0, -3 - 7 * (t - 8.2)), Math.PI); walker(5, LADY, "lady", O3(-6.6, 0.18, -1 - 1.0 * (t - 8)), 0.05, -1, "smile"); guy(6, WORK, "work", -5.75, 0.18, -4.4, "neutral", HANG(-1), [0.3, 1.05, "fist", -1.2], { free: "LR", look: 0.7 }); guy(7, GRAN, "gran", -6.7, 0.18, -5.0, "neutral", [-0.2, 0.9], [0.2, 0.9], { free: "LR", look: 0.7 }); guy(10, LADY, "lady", -5.2, 0.18, -8.6, "laugh", [-0.3, 1.0], [0.42, 1.5, "open"], { free: "LR", look: 0.7 }); guy(11, GIRL(0), "g0", -5.7, 0.18, -9.4, "grin", [-0.4, 1.5, "open"], [0.4, 1.5, "open"], { free: "LR", sc: 0.72, look: 0.7 }); walker(12, YARD, "yard", O3(-5.5, 0.18, -13 + 1.3 * (t - 8)), 0, 1, "whistle"); pigeons(5, 1.5, 0.4, 9.2); break; }
    case 5: { // same stops, same three people: one yawns, one reads, one checks the time
      bus(-3.35, 0, -12, 0, { max: "front", open: true }); const c5 = t - 10.8;
      guy(8, GRAN, "gran", -5.0, 0.18, -5.6, c5 > 0.65 ? "angry" : "tired", [-0.3, 0.86, "fist", 1.2], go2(11.25, [0.3, 0.9, "fist", 1.4], [0.06, 1.12, "fist", 2.8]), { look: c5 > 0.65 ? 0 : 0.7, facing: 1, tilt: 9 * bump(11.3, 0.5) });
      const N = guy(9, SUIT, "suit", -5.7, 0.18, -4.6, c5 > 0.8 ? "shock" : "tired", [-0.2, 1.08, "fist", 0], [0.2, 1.08, "fist", 3.1], { look: -0.2, facing: 0, tilt: -6 }); fx2("news", 320, 246, newsD, N(0, 1.02 - 0.08 * glide01((t - 11.55) / 0.15), 0.2), 0.52, { rot: 0.05 * Math.sin(t * 9) });
      guy(10, WORK, "work", -5.95, 0.18, -7.6, "yawn", go2(11.0, [-0.3, 1.0], [-0.42, 1.72, "fist", -1.6]), go2(11.08, [0.3, 1.0], [0.4, 1.76, "fist", -1.6]), { look: 0, facing: 0, roll: 0.09 * Math.sin(t * 4) }); break; }

    case 6: { // nickels, dimes, transfers
      veh("farebox", "", O3(-0.62, -0.02, 0.0), 0.25, { s: 0.74 }); const nod = Math.abs(Math.sin((t - 12.2) * 3.2)); const D = drive({ st: 0.04 * Math.sin(t * 2), free: "R", to: [lerp(398, 350, glide01((t - 13.2) / 0.2)) + 2 * Math.sin(t * 3), lerp(432, 470, glide01((t - 13.2) / 0.2)) + 8 * nod], rp: "fist", rd: -2.2, lean: 4 * Math.sin(t * 1.4) });
      const T0 = [12.2, 12.72, 13.2], CO = ["#7a7098", "#a4532c", "#4f62a8"]; T0.forEach((t0, i) => { const u = (t - t0) / 0.55; if (u > -0.3 && u < 1) { const reach = Math.sin(clamp01((u + 0.3) / 1.3) * Math.PI), A = O3(-1.3, 0.92, 0.0), H = O3(-1.02 + 0.33 * reach, 0.98 + 0.26 * reach, 0.1); limb(A, H, CO[i], 1, 0.02, { pose: "open", dir: 0.35, t: -1 }); } if (u > 0.3 && u < 0.85) for (let k = 0; k < 3; k++) { const v = clamp01((u - 0.3 - k * 0.09) / 0.32); if (v > 0 && v < 1) card(out, `cn${Math.floor(t * 24 + k * 3) % 8}`, 120, 120, coinD(Math.floor(t * 24 + k * 3) % 8), O3(-0.66 + 0.04 * k, lerp(1.2, 0.95, v * v), 0.14), 0.14, 0.14); } }); if (t > 13.3) fx2("tick", 220, 120, tickD, D(316, 462 + 8 * nod, 0.12), 0.24, { rot: 0.12 * Math.sin(t * 9) }); guy(11, SUIT, "suit", -0.68, 0, -2.4, "tired", [-0.1, 0.96], [0.12, 0.96], { sc: 0.85, blob: false, free: "LR", look: 0.7, facing: 1 }); break; }
    case 7: { // out of the garage
      const u = t - 14.3, z = -19 + 6.2 * (1 - Math.exp(-0.75 * Math.max(0, u))) * 1.9; bus(0.0, 0, z, 0, { run: 4, max: "front" }); trail(4, O3(-0.9, 0, z - 4.7), -0.7, 1.2, "214,206,226", -0.8, 0.9); const wv2 = 0.16 * Math.sin(t * 7); guy(12, YARD, "yard", 1.5, 0, -2.6, "smile", [-0.3, 1.0 + 0.02 * say(1), "fist", 1.2], [0.5, 1.42 + wv2, "point", -0.2 + wv2], { look: -0.7, facing: -1, roll: 0.03 * Math.sin(t * 7) }); guy(13, BUSD(1), "bd1", -2.7, 0, -8.5, "yawn", [-0.12, 1.32, "open", -1.4], [0.3, 1.0, "fist"], { free: "R", look: 0.6 }); break; }
    case 8: { // and turned the other way
      const u = glide01((t - 16.7) / 1.5), yaw = -Math.PI / 2 * u, z = lerp(-9.6, -5.2, u) - 0.4, x = lerp(0.2, -0.4, u) - 1.6 * clamp01(t - 17.9) ** 1.5; bus(x, 0, z, yaw, { run: 5, max: u > 0.35 ? "side" : "front", roll: 0.05 * Math.sin(u * Math.PI), hx: lerp(0.5, 0.85, clamp01((u - 0.2) * 2)) }); trail(5, O3(x + 2.6, 0, z + 0.8), 1.2, 1.2, "214,206,226", 0.7, 0.7); void yaw;
      const shock = t > 17.25; guy(12, YARD, "yard", -2.35, 0, -1.7, shock ? "shock" : "smile", shock ? go2(17.25, [-0.3, 1.0], [-0.42, 1.5, "open"]) : [-0.3, 1.0, "fist", 1.2], shock ? go2(17.35, [0.5, 1.4], [0.24, 1.62, "open", -2.0]) : [0.5, 1.42 + 0.16 * Math.sin(t * 7), "point", -0.2], { look: -0.2, facing: 0, roll: shock ? -0.07 : 0, sc: 0.9 }); break; }
    case 9: { // over the George Washington Bridge
      const z = -23 + 11 * (t - 18.6); bus(-1.9, 0, z, 0, { run: 10, max: "front" }); trail(5, O3(-2.6, 0, z - 4.8), -0.5, 1.2, "214,206,226", -1.2, 0.7); veh("car", "#ffc81a", O3(2.6, 0, 2 - 13 * (t - 18.6)), Math.PI); veh("car", "#4f62a8", O3(-1.9, 0, z - 17), 0); gulls(5, 0.5, 7, -10, 1.1, 1.2); break; }
    case 10: { // breakfast in New Jersey
      const ch = 9 * Math.abs(Math.sin(t * 7)), g2 = t < 20.9; const [L, R] = hk(f, [[602, [196, 520], [430, 500]], [612, [196, 520], [386, 372]], [622, [196, 520], [428, 498]], [634, [196, 470], [430, 500]], [642, [232, 380], [430, 500]], [652, [190, 480], [430, 500]]]); bus(1.2, -1.2, -9, -Math.PI / 2, { max: null }); mx(0, 0.0, -2.15, 1.12, { L, R: [R[0], R[1] - ch * 0.4], hl: "mug", hr: "fork", k: 10, lean: 4 * Math.sin(t * 6) }); fx2(`plt${g2}`, 320, 130, plateD(g2 ? 1 : 0.4), O3(0.05, 1.18, -1.1), 0.5); smoke("mg", O3(-0.3, 1.35, -1.3), 3, 1.4, 0.24, 0.4, 0.03, 0, "255,243,222", 0.6);
      const po = glide01((t - 20.6) / 0.3); guy(14, COOK, "cook", 0.78, 0, -2.6, "smile", go2(20.6, [-0.26, 1.1], [-0.32, 1.12, "open", 3.0]), [0.3, 0.95, "fist", 2.2], { free: "R", look: -0.7, facing: -1, tilt: 5 * bump(20.6, 0.8) }); void po; guy(15, WORK, "work", -0.84, 0, -2.8, "neutral", [-0.2, 1.1], [0.05, 1.28 + 0.03 * Math.sin(t * 4), "fist", -1.8], { free: "L", look: 0.6, facing: 1 }); break; }
    case 11: { // and kept on going
      const x = TT.roadX(11, t); bus(x, 0, -5.8, -Math.PI / 2, { run: 10, max: "side" }); trail(6, O3(x + 4, 0, -4.7), 1.8, 1.3, "226,206,180", 0.5, 0.7); for (let i = 0; i < 4; i++) sheep(i, x - 7 + i * 3.4 - 0.5 * (t - 22), -9.4 - (i % 2) * 0.8, { w: 1.5, look: 0.8, wow: i % 2 === 0, flip: i === 2 }); gulls(3, x - 2, 6.4, -12, 0.8); break; }
    case 12: { // he parks near the White House
      const u = 1 - Math.exp(-1.7 * Math.max(0, t - 24.05)), x = lerp(9.5, 4.3, u); bus(x, 0, -2.6, -Math.PI / 2, { run: 9 * (1 - u), max: "side", pitch: 0.03 * bump(25.6, 0.6) }); if (t < 25.6) trail(4, O3(x + 4, 0, -1.6), 1.2, 1.1, "226,214,230", 0.4, 0.7); const n = 0.05 * Math.abs(Math.sin(t * 7)); guy(16, LADY, "lady", -2.1, 0.05 * bump(25.2, 0.4), 2.2, t > 25 ? "shock" : "smile", go2(25.0, [-0.3, 0.9], [-0.36, 1.5 + n, "open"]), go2(25.2, [0.34, 1.0 + n, "fist"], [0.52, 1.2 + n, "point", 0]), { look: 0.8, facing: 1, tilt: 8 * bump(25.2, 0.5) }); guy(17, SUIT, "suit", -1.15, 0, 1.3, t > 25.3 ? "shock" : "grin", go2(25.4, [-0.12, 1.12, "fist", -1.2], [-0.42, 1.5, "open"]), go2(25.4, [0.16, 1.12, "fist", -1.8], [0.42, 1.5, "open"]), { look: t > 25.3 ? 0.8 : -0.7, facing: t > 25.3 ? 1 : -1, tilt: t > 26 ? 8 : 0 }); gulls(3, 0, 9, -20, 0.9); break; }
    case 13: { // the policeman wants to know
      const W = bus(3.05, 0, -2.6, -Math.PI / 2, { max: "side", hz: 3.2 }); void W; const tap = 0.05 * Math.abs(Math.sin(t * 9)); guy(18, COP, "cop", -0.7, 0, -0.55, ex<Expr>(t, [0, "stern"], [28.3, "angry"], [29.0, "stern"]), [-0.36, 0.92, "fist", 1.4], go2(28.2, [0.3, 1.05, "fist", -0.4], [0.46, 1.42 + tap, "point", -0.35]), { free: t > 28.2 ? "L" : "LR", look: 0.7, facing: 1, tilt: 6 * Math.sin((t - 27.3) * 3.2), roll: 0.05 * bump(28.2, 0.9), sc: 0.98 }); sweat(O3(-0.15, 0, -1.2), 0); gulls(2, 0, 6, -15, 0.7); break; }
    case 14: { // waiting for some union officials, officer
      bus(3.2, 0, -2.6, -Math.PI / 2, { max: "side", hz: 3.2, tilt: 0.05 * Math.sin(t * 3) }); const nod = 6 * Math.sin((t - 29.6) * 5); const PJ = guy(18, COP, "cop", -0.62, 0, -0.95, t > 31.4 ? "stern" : "neutral", [-0.14, 0.86, "fist", 0.2], t > 31.4 ? go2(31.4, [0.1, 0.98, "fist", 2.6], [0.4, 1.5, "fist", -2]) : [0.1 + 0.03 * Math.sin(t * 16), 0.98 + 0.02 * Math.sin(t * 9), "fist", 2.6], { look: 0.8, facing: 1, tilt: nod, sc: 0.98 }); fx2("pad", 220, 300, padD, PJ(-0.06, 0.92, 0.18), 0.24, { rot: 0.1 + 0.03 * Math.sin(t * 9) }); if (t < 31.4) fx2("pen", 120, 140, penD, PJ(0.12 + 0.03 * Math.sin(t * 16), 1.02 + 0.02 * Math.sin(t * 9), 0.24), 0.11); break; }
    case 15: { // they are in there, on business
      bus(3.2, 0, -2.6, -Math.PI / 2, { max: "side", hz: 3.2 }); const T0 = 32.65; guy(18, COP, "cop", -1.03, 0, -0.8, t > T0 + 0.7 ? "dazed" : "neutral", go2(T0 + 0.7, [-0.3, 0.95], [-0.15, 1.6, "fist", -1.0]), [0.3, 0.95, "fist", 1.8], { free: t > T0 + 0.7 ? "R" : "LR", look: t > T0 + 0.6 ? 0.6 : -0.7, facing: t > T0 + 0.6 ? 0 : -1, tilt: t > T0 + 0.7 ? 10 + 2 * Math.sin(t * 8) : -5, sc: 0.98 }); gulls(3, -2, 7, -18, 0.8); guy(60, LADY, "lady", -3.1, 0.2, -5.6, "smile", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.8 }); walker(61, SUIT, "suit", O3(-5.2 + 1.1 * (t - 32.5), 0.2, -7.6), 1, 0, "smile"); break; }
    case 16: { // a sailor with his thumb out
      const u = 1 - Math.exp(-2.4 * Math.max(0, t - 34.35)), x = lerp(9, 3.6, u); bus(x, 0, -5.4, -Math.PI / 2, { run: 9 * (1 - u), max: "side" }); trail(4, O3(x + 3.8, 0, -4.2), 1.2, 1.2, "226,206,180", 0.4, 0.7); const th = 0.07 * Math.sin(t * 9), got = t > 35.6; const SJ = guy(19, SAIL, "sail", -1.5, 0, -1.3, got ? "grin" : "smile", [-0.32, 0.86, "fist", 1.4], got ? [0.4, 1.56 + th, "open"] : [0.5, 1.2 + th, "fist", -1.57], { free: got ? "L" : undefined, look: 0.8, facing: 1, roll: 0.06 * Math.sin(t * 6) }); fx2("dbag", 220, 360, bagD, O3(-2.1, 0.42, -1.1), 0.52); if (!got) { const h = SJ(0.5, 1.29 + th, 0.05); card(out, "thmb", 60, 110, (p) => { p.stroke([[30, 90], [30, 26]], 40, INKC); p.stroke([[30, 90], [30, 26]], 21, SK[0]); }, h, 0.1, 0.183, { rot: -0.1 }); } break; }
    case 17: { // the sailor rides along, singing
      drive({ lean: 6 * Math.sin(t * 6) }); const k = Math.sin(t * 6); guy(19, SAIL, "sail", -0.9, 0, -1.2, k > -0.2 ? "laugh" : "grin", [-0.42, 1.42 + 0.1 * k, "open"], [0.34, 1.0 - 0.06 * k, "open"], { look: 0.5, facing: 1, roll: 0.06 * k, sc: 0.85 }); break; }
    case 18: { // thirteen hundred miles on the map
      const u = glide01((t - 37.4) / 1.3); card(out, `map${q(u, 40)}`, 1200, 1500, mapE(q(u, 40)), O3(0.1, 2.45, -3.0), 2.7, 3.375, { yaw: 0 }); motes(6, O3(0, 2, -1.6)[0], 2, -1.6, 2); break; }
    case 19: { // Hollywood!
      const W = bus(4.2 + 3 * Math.exp(-2.4 * (t - 38.7)), 0, -6.6, -Math.PI / 2, { max: null }); void W; veh("sign", "HOLLYWOOD", O3(0.0, 2.05, -3.4)); const [L, R] = hk(f, [[1164, [150, 420], [450, 420]], [1190, [120, 270], [480, 270]], [1212, [110, 290], [430, 560]]]); mx(-0.15, 0.1 * Math.abs(Math.sin(t * 6)) * (t > 39.6 ? 1 : 0), -0.3, 1.05, { L, R, lp: "open", rp: "open", k: 19 }); guy(60, LADY, "lady", 0.72, 0, -2.4, t > 39.7 ? "laugh" : "shock", [-0.4, 1.5 + 0.1 * Math.sin(t * 9), "open"], [0.3, 1.0], { free: "R", look: -0.7, facing: -1 }); flam(2, 1.45, -1.5, 0.95, true); gulls(4, 0, 5.4, -9, 0.8); break; }
    case 20: { // Hollywood, FLORIDA
      veh("sign", "HOLLYWOOD", O3(0.0, 2.05, -3.4)); const T0 = 40.9, u = (t - T0), y = u < 0 ? 7 : 2.62 + 4 * Math.max(0, 1 - u / 0.2) ** 2 + 0.12 * Math.abs(Math.sin(u * 12)) * Math.exp(-u * 5); fx2("flbd", 1000, 560, boardD, O3(0.0, y + 0.1625, -2.95), 2.5, { rot: 0.05 * Math.sin(u * 9) * Math.exp(-Math.max(0, u) * 2.4), yaw: 0 }); dust("bd", O3(0, 2.2, -3.2), T0 + 0.18, 1.6); { const [L, R] = hk(f, [[1224, [170, 560], [430, 560]], [1234, [140, 300], [440, 560]], [1246, [120, 420], [480, 420]]]); mx(-0.1, 0, -1.6, 1.02, { L, R, lp: "open", rp: "open", k: 20, hop: 26 * bump(40.98, 0.3) }); } flam(3, -1.15, -2.2, 0.72, false, 0.0); flam(1, 1.05, -1.9, 0.68, true); gulls(3, 0, 4.4, -8, 0.6); break; }
    case 21: { // and he was broke
      const [L, R] = hk(f, [[1261, [176, 620], [424, 620]], [1270, [128, 610], [472, 610]], [1286, [150, 500], [450, 500]]]); mx(0, 0, -2, 1.1, { L, R, lp: "open", rp: "open", k: 21 }); for (const sd of [-1, 1]) { const o = glide01((t - 42.25) / 0.18); if (o > 0) fx2("pok" + sd, 120, 160, (p) => { p.poly([[20, 16], [100, 16], [112, 110], [60, 150], [10, 110]], "#fff3de", 13); p.stroke([[60, 60], [60, 130]], 5); }, O3(sd * 0.225, 0.66, -1.9), 0.2 * o, { rot: -sd * 0.3 }); } for (let k = 0; k < 2; k++) { const u = t - 42.3 - k * 0.2; if (u > 0) card(out, `mth${Math.floor(t * 14 + k) % 2}`, 160, 160, mothD(Math.floor(t * 14 + k) % 2), O3((k ? 1 : -1) * (0.42 + 0.2 * Math.sin(u * 5)), 0.7 + 0.9 * u, -1.8), 0.17, 0.17, { rot: 0.3 * Math.sin(u * 8) }); } veh("bus", "", O3(3.4, 0, -6.6), -Math.PI / 2); for (const wz of BUS.wz) veh("wheel", "", O3(3.4 - wz, 0.52, -5.37), -Math.PI / 2); guy(60, GIRL(0), "g0", -0.8, 0, -4.2, t > 42.3 ? "shock" : "smile", [-0.3, 1.0], [0.3, 1.0], { free: "LR", sc: 0.72, look: 0.7, facing: 1 }); gulls(2, 0, 4.5, -9, 0.7); break; }
    case 22: { // a telegram to the bus company
      veh("table", "2.6,0.6,0.98,#a4532c,#6e3426,x", O3(0.3, 0, -1.75)); const tp = 9 * Math.abs(Math.sin(t * 15)), [L, R] = hk(f, [[1295, [206, 470], [400, 470]], [1318, [214, 400], [420, 440]], [1336, [160, 450], [404, 330]]]); mx(-0.52, 0, -2.4, 1.08, { L, R, rp: t > 44.5 ? "open" : "point", rd: -1.2, k: 22, lean: 6 }); guy(20, CLERK, "clerk", 0.72, 0, -2.4, ex<Expr>(t, [0, "neutral"], [44.4, "shock"]), [-0.22, 1.05, "fist", 1.0], [0.08, 1.02 + 0.0012 * tp, "point", 1.5], { free: "L", look: t > 44.4 ? -0.7 : 0.1, facing: -1 }); fx2("tel0", 600, 420, telD(false), O3(0.1, 1.06, -1.35), 0.46, { rot: 0.04 }); if (Math.sin(t * 15) > 0.2) for (let k = 0; k < 3; k++) card(out, "star", 160, 160, starD, O3(0.75 + 0.16 * Math.cos(k * 2.1 + t), 1.2 + 0.1 * k, -1.5), 0.09, 0.09, { rot: k + t }); break; }
    case 23: { // please send fifty dollars
      const J = guy(21, BOSS, "boss", 0, 0, -1.9, ex<Expr>(t, [0, "neutral"], [45.75, "shock"], [46.4, "angry"]), [-0.36, 1.06, "fist", 0.2], [0.36, 1.06, "fist", 2.9], { look: t < 45.8 ? 0 : t > 46.6 ? 0.3 : 0, tilt: t < 45.8 ? 5 : 0, roll: 0.02 * Math.sin(t * 24) * (t > 46.4 ? 1 : 0) }); fx2("tel1", 600, 420, telD(true), J(0, 0.95 + 0.008 * Math.sin(t * 20) * (t > 46.4 ? 1 : 0), 0.2), 0.72, { rot: 0.02 * Math.sin(t * 5) }); for (const sd of [-1, 1]) fx2("fing", 120, 164, fingD, J(sd * 0.35, 0.92, 0.26), 0.12); if (t > 46.4) for (const sd of [-1, 1]) smoke("st" + sd, O3(sd * 0.3, 1.72, -1.95), 4, 0.6, 0.26, 0.35, sd * 0.4, 0, "255,250,240", 0.85); guy(22, BUSD(1), "bd1", 0.72, 0, -3.1, t > 46.4 ? "nervous" : "neutral", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: -0.7, facing: -1 }); break; }
    case 24: { // two detectives
      const a = glide01((t - 47.45) / 0.35), b1 = glide01((t - 47.62) / 0.35); const [L, R] = hk(f, [[1418, [196, 560], [410, 480]], [1430, [130, 330], [430, 500]]]); mx(0, 0, -2.5, 1.02, { L, R, lp: t > 47.7 ? "open" : "fist", hr: "coco", k: 24, hop: 30 * bump(47.7, 0.3) }); guy(23, DET1, "det1", lerp(-2.4, -0.72, a), 0.04 * Math.abs(Math.sin(t * 12)) * (1 - a), -2.0, "stern", [-0.3, 0.86, "fist", 1.5], go2(48.1, [0.24, 1.0], [0.46, 1.32, "point", -0.15]), { free: "L", look: 0.8, facing: 1 }); guy(24, DET2, "det2", lerp(2.4, 0.74, b1), 0.04 * Math.abs(Math.sin(t * 12 + 1)) * (1 - b1), -2.0, "stern", go2(48.3, [-0.24, 1.0], [-0.12, 1.32, "fist", -1.1]), [0.3, 0.86, "fist", 1.5], { free: "R", look: -0.8, facing: -1 }); if (t < 48.2) for (const sd of [-1, 1]) dust("dt" + sd, O3(sd * 0.8, 0, -1.7), sd < 0 ? 47.7 : 47.85, 0.8); veh("bus", "", O3(3.6, 0, -6.8), -Math.PI / 2); for (const wz of BUS.wz) veh("wheel", "", O3(3.6 - wz, 0.52, -5.57), -Math.PI / 2); gulls(3, 0, 4.4, -9, 0.7); break; }
    case 25: { // and a mechanic, to drive the bus home
      const st = Math.abs(Math.sin(t * 7)); guy(25, MECH, "mech", 0.02, 0.05 * st * (t < 50 ? 1 : 0), -2.1, ex<Expr>(t, [0, "proud"], [50.4, "grin"]), [-0.46, 0.9, "fist", 1.4], go2(49.9, [0.44, 1.5, "fist", -1.4], [0.1, 1.12, "fist", 2.6]), { look: t < 50.2 ? 0 : 0.5, tilt: 5 * Math.sin(t * 3.4) }); fx2("tbox", 300, 210, boxD, O3(-0.5, 0.72, -1.92), 0.44, { rot: 0.08 * Math.sin(t * 7) }); guy(23, DET1, "det1", -1.0, 0, -3.2, "smile", [-0.2, 1.0], go2(49.4, [0.2, 1.0], [0.44, 1.28, "open", 0]), { free: "L", look: 0.8, facing: 1 }); const [L, R] = hk(f, [[1473, [190, 560], [410, 560]], [1500, [232, 356], [372, 580]]]); mx(0.9, 0, -3.0, 1.0, { L, R, lp: "fist", ld: -1.2, k: 25 }); veh("bus", "", O3(3.0, 0, -7.4), -Math.PI / 2); for (const wz of BUS.wz) veh("wheel", "", O3(3.0 - wz, 0.52, -6.17), -Math.PI / 2); gulls(2, -1, 4.6, -9, 0.7); break; }
    case 26: { // he could not handle it
      const j = [52.0, 52.7, 53.3, 53.9].reduce((a, t0) => a + (t > t0 ? Math.exp(-(t - t0) * 4) * Math.sin((t - t0) * 20) : 0), 0), st = 0.9 * Math.sin(t * 5.2), cx = 0.02, cy = 0.62, W2 = (u: number): V3 => O3(cx + 0.37 * Math.cos(u), cy + 0.045 - 0.155 * Math.sin(u), -0.12); P(525, MECH, "mech", O3(0, -0.42 + 0.05 * j, -0.45), { mode: "stand", expr: mood(25, t > 53.2 ? "shock" : "nervous"), noArms: true, look: q(0.8 * Math.sin(t * 7), 4), headTilt: q(14 * j + 6 * Math.sin(t * 5), 3) }, { roll: 0.08 * j, blob: false });
      card(out, `mwh${q(st, 20)}`, 600, 700, (p) => { p.g.translate(0, -300); wheelD(p, st); }, O3(cx, cy - 0.17, -0.2), 1.25, 1.46); for (const [sd, u] of [[-1, Math.PI + st * 0.7], [1, st * 0.7]] as const) arm2(O3(sd * 0.21 + 0.05 * j, 0.74, -0.4), W2(u), { coat: MECH.jacket, dn: 0.12, pose: "fist", dir: sd < 0 ? 0.2 : 2.9, t: sd, bend: sd < 0 ? -1 : 1, L: 0.42 });
      guy(23, DET1, "det1", -0.62 + 0.1 * j, 0.12 * Math.abs(j), -1.5, "shock", [-0.4, 1.5, "open"], [0.36, 1.46, "open"], { sc: 0.85, roll: 0.3 * j, blob: false }); const [L, R] = [[150 + 20 * j, 330] as P2, [440, 330 - 30 * j] as P2]; mx(0.56 + 0.12 * j, -0.12 + 0.1 * Math.abs(j), -1.9, 0.95, { L, R, lp: "open", rp: "open", noLegs: true, k: 26 }, 0.25 * j); sweat(O3(0, 0, 0), 0); break; }
    case 27: { // the way back, with the driver at the wheel
      const x = TT.roadX(27, t); bus(x, 0, -2.7, Math.PI / 2, { run: 10, max: "front", hx: 0.68, riders: [[-0.45, 3.4, DET1, "det1", "smile"], [0.3, 1.5, DET2, "det2", "sleep"], [-0.6, 0.6, MECH, "mech", "sleep"]] }); trail(5, O3(x - 4.6, 0, -2.2), -1.6, 1.3, "226,206,180", 0.5, 0.7); gulls(3, x + 6, 5.6, -12, 0.8); for (let i = 0; i < 3; i++) sheep(i + 5, x - 2 + i * 4, -9.6, { w: 1.4, look: 0.8 }); break; }
    case 28: { // the man who took it
      drive({ lean: 5 * Math.sin(t * 5) }); const wk = t > 57.35 && t < 57.95, nod = wk ? -0.3 * bump(57.35, 0.4) : glide01(t < 57.4 ? (t - 56.3) / 0.95 : (t - 57.95) / 0.4); guy(25, MECH, "mech", -0.92, (wk ? 0.08 * bump(57.35, 0.25) : 0), -1.2, wk ? "shock" : "sleep", wk ? [-0.3, 1.2, "open"] : [-0.12, 0.92 - 0.05 * nod, "fist", 0.4], wk ? [0.32, 1.25, "open"] : [0.14, 0.9 - 0.05 * nod, "fist", 2.6], { sc: 0.85, tilt: 24 * nod, roll: 0.13 * nod, blob: false }); guy(24, DET2, "det2", 0.5, 0, -2.3, "smile", [-0.2, 1.05, "fist", 0.2], [0.18, 1.2, "fist", 2.4], { sc: 0.85, blob: false, look: -0.6 }); fx2("cc2", 220, 240, (p) => { p.ell(110, 150, 78, 72, "#a4532c", 15); p.ell(110, 122, 54, 30, "#fff3de", 9); p.stroke([[120, 126], [160, 24]], 22, INKC); p.stroke([[120, 126], [160, 24]], 10, "#d9352c"); }, O3(0.43, 0.9, -2.05), 0.26); break; }
    case 29: { // grand larceny
      const bang = Math.max(0, Math.sin((t - 58.25) * 7)); const J = guy(26, JUDGE, "judge", 0, 1.0, -3.25, t > 59.2 ? "angry" : "stern", go2(59.0, [-0.3, 1.1], [-0.36, 1.12, "point", 1.9]), [0.42, 1.12 + 0.3 * bang, "fist", -1.2], { sc: 1.05, blob: false, tilt: 4 * Math.sin(t * 5) }); fx2("gvl", 200, 200, (p) => { p.stroke([[100, 190], [100, 80]], 32, INKC); p.stroke([[100, 190], [100, 80]], 15, "#a4532c"); p.poly([[30, 24], [170, 24], [170, 92], [30, 92]], "#a4532c", 15); p.stroke([[56, 26], [56, 90]], 8); p.stroke([[144, 26], [144, 90]], 8); }, J(0.44, 1.26 + 0.3 * bang, 0.16), 0.32, { rot: -0.7 * (1 - bang) - 0.2 });
      const [L, R] = hk(f, [[1744, [196, 600], [404, 600]], [1774, [190, 470], [410, 470]], [1790, [250, 520], [350, 520]]]); mx(-0.12, 0, -1.7, 0.92, { L, R, cap: false, hl: undefined, lp: "open", rp: "open", k: 29 }); guy(18, COP, "cop", 0.68, 0, -2.1, "stern", [-0.1, 1.0, "fist", 0], [0.1, 1.02, "fist", 3], { free: "LR", look: -0.8, facing: -1, sc: 0.95 }); break; }
    case 30: { // in the Bronx he was a hero: carried on two drivers' shoulders through a real crowd
      bus(1.0, 0, -9.6, 0, { max: null, riders: [[0.5, 3.0, BUSD(3), "bd3", "laugh"]] }); const hp = 0.1 * Math.abs(Math.sin(t * 7)), w = 30 * Math.sin(t * 9);
      for (const sd of [-1, 1]) guy(27 + sd, sd < 0 ? BUSD(2) : BUSD(0), sd < 0 ? "bd2" : "bd0", sd * 0.44, hp * 0.6, -3.2, "laugh", sd < 0 ? [-0.42, 1.5 + 0.1 * Math.sin(t * 9), "open"] : [-0.2, 1.24, "fist", 3.1], sd < 0 ? [0.2, 1.24, "fist", 0] : [0.42, 1.5 + 0.1 * Math.sin(t * 9 + 1), "open"], { look: -sd * 0.4, amp: 0.3 });
      mx(0, 1.02 + hp, -3.02, 1.0, { mode: "sit", L: [150 + w, 260], R: [450 + w, 270], lp: "open", rp: "open", k: 30, lean: 6 * Math.sin(t * 7) });
      ([[-1.15, -2.9, GRAN, "gran"], [1.18, -2.8, SUIT, "suit"], [-1.7, -3.9, WORK, "work"], [1.75, -4.0, LADY, "lady"], [-1.2, -5.2, PRESS, "press"], [1.3, -5.4, GIRL(1), "g1"], [-2.2, -5.6, GIRL(0), "g0"], [2.3, -5.8, YARD, "yard"]] as [number, number, Outfit, string][]).forEach(([x, z, o, k], i) => {
        const j = Math.max(0, Math.sin(t * (7 + (i % 3)) + i * 1.9)), sd = x < 0 ? 1 : -1, wv = 0.08 * Math.sin(t * 11 + i), hi: H2 = [sd * 0.4, 1.56 + wv, i % 3 === 2 ? "fist" : "open", -1.57], lo: H2 = i % 2 ? [-sd * 0.4, 1.44 - wv, "open"] : [-sd * 0.3, 1.1 + wv, "fist", -1.57], sc = k[0] === "g" && k !== "gran" ? 0.74 : 0.96;
        const J = guy(70 + i, o, k, x, 0.16 * j, z, i % 2 ? "grin" : "laugh", sd > 0 ? lo : hi, sd > 0 ? hi : lo, { sc, look: sd * 0.7, facing: sd as 1 | -1 }); if (i % 3 === 2) fx2("flag" + Math.round(8 * Math.sin(t * 11 + i)), 220, 300, flagD(Math.round(8 * Math.sin(t * 11 + i))), J(sd * 0.4 + 0.14, 1.72 + wv, 0.16), 0.34); });
      for (let i = 0; i < 4; i++) { const u = (t - 60.3 - i * 0.37) / 1.1; if (u > 0 && u < 1) fx2("ht" + i, 240, 160, hat1D(["#6e3426", "#4e4372", "#ffc81a", "#a4532c"][i]), O3([-1.0, 1.1, -0.7, 1.3][i] + 0.3 * u, 1.6 + 5.2 * u * (1 - u), -3.4 - 0.5 * i), 0.44, { rot: u * 7 * (i % 2 ? 1 : -1) }); }
      for (const sd of [-1, 1]) for (let i = 1; i < 3; i++) crowd(i * 2 + (sd > 0 ? 1 : 0), sd * (3.0 + i * 0.5), -3.6 - i * 3.0, 3.8, -sd * 0.35, 0); confetti(80, 2.5, 12); break; }

    case 31: { // his fellow drivers pass the cap round
      const T0 = [62.7, 63.2, 63.75], n = 1 + T0.filter((x) => t > x + 0.25).length * 2; mx(0, 0, -3.6, 1.05, { L: [300 - 98, 478 - 14 * T0.reduce((a, x) => a + bump(x + 0.2, 0.25), 0)] as P2, R: [300 + 98, 478 - 14 * T0.reduce((a, x) => a + bump(x + 0.2, 0.25), 0)] as P2, cap: false, k: 31 }); const J = guy(30, BUSD(2), "bd2", -0.62, 0, -2.5, "smile", t < 63.0 ? [-0.14, 1.02, "fist", 0.4] : go2(63.9, [-0.3, 0.8, "fist", 1.5], [-0.42, 1.5, "open"]), t < 62.9 ? go2(62.45, [0.3, 0.8, "fist", 1.5], [0.44, 1.3, "open", 0.2]) : go2(63.1, [0.44, 1.3, "open", 0.2], [0.24, 1.0, "fist", 2.6]), { look: 0.7, facing: 1 }); void J; const c = O3(0.0, 0.98 + 0.03 * T0.reduce((a, x) => a + bump(x + 0.2, 0.25), 0), -3.42); fx2(`hc${n}`, 340, 240, hatcD(n), c, 0.52); guy(31, BUSD(1), "bd1", 0.6, 0, -2.5, "grin", go2(62.6, [-0.1, 0.9], [-0.42, 1.34, "fist", 2.6]), [0.3, 0.88, "fist", 1.7], { look: -0.7, facing: -1, tilt: 6 * bump(62.7, 0.6) }); guy(32, BUSD(3), "bd3", -1.02, 0, -4.5, "smile", [-0.3, 1.0], [0.4, 1.45, "fist", -0.4], { free: "LR", look: 0.7, facing: 1 }); guy(33, BUSD(0), "bd0", 1.05, 0, -4.5, "grin", [-0.4, 1.4, "fist", 2.8], [0.3, 1.0], { free: "LR", look: -0.7, facing: -1 }); T0.forEach((t0, i) => { const u = (t - t0) / 0.3; if (u > 0 && u < 1) fx2("bill", 160, 100, (p) => { p.poly([[10, 14], [150, 14], [150, 86], [10, 86]], "#5f9e52", 11); p.ell(80, 50, 22, 24, "#fff3de", 6); }, O3(lerp([0.42, -0.9, 0.95][i], 0, u), lerp(1.42, 1.22, u) + 0.3 * Math.sin(u * Math.PI), lerp(-2.3, -3.3, u)), 0.26, { rot: u * 5 }); }); bus(0.5, 0, -14, 0, { max: null }); break; }
    case 32: { // his job back
      const T0 = 65.9, u = glide01((t - T0) / 0.3), on = t > T0 + 0.42; const J = guy(21, BOSS, "boss", 0.52, 0, -1.9, ex<Expr>(t, [0, "stern"], [66.2, "smile"]), t < 66.4 ? go2(65.86, [-0.4, 0.98, "fist", 3.0], [-0.62, 1.42, "open", 3.0]) : go2(66.4, [-0.62, 1.42, "open", 3.0], [-0.14, 1.02, "fist", 3.0]), [0.32, 0.9, "fist", 1.8], { look: -0.7, facing: -1, tilt: 6 * bump(66.3, 0.5) }); const cp = J(-0.42, 1.06), hd = O3(-0.42, 1.62, -1.75); if (!on) card(out, "capc", 340, 240, (p) => { p.g.translate(-130, -72); capD(p, 0); }, [lerp(cp[0], hd[0], u), lerp(cp[1], hd[1], u) + 0.2 * Math.sin(u * Math.PI), lerp(cp[2], hd[2], u) + 0.1 * u], 0.74, 0.74 * 240 / 340, { rot: 0.3 * Math.sin(u * Math.PI) }); const [L, R] = hk(f, [[1955, [196, 580], [404, 580]], [1974, [160, 470], [440, 470]], [1992, [196, 262], [404, 262]], [2004, [150, 420], [450, 420]]]); mx(-0.42, 0, -1.85, 1.06, { L, R, lp: "open", rp: "open", cap: on, k: 32, hop: on ? 14 * Math.abs(Math.sin((t - T0) * 8)) : 0 }); motes(6, O3(0, 1.8, -1)[0], 1.8, -1, 2.4); break; }
    case 33: { // the charge was dropped
      const T0 = 67.6, rip = clamp01((t - T0) / 0.25), J = guy(26, JUDGE, "judge", 0, 0.98, -3.25, t > T0 ? "smile" : "neutral", [lerp(-0.26, -0.62, rip), 1.2 + 0.1 * rip, "fist", 0.2], [lerp(0.26, 0.62, rip), 1.2 + 0.1 * rip, "fist", 2.9], { sc: 1.05, blob: false }); if (rip <= 0) fx2("chg0", 500, 600, chargeD(0), J(0, 1.2, 0.2), 0.62); else for (const h of [1, 2] as const) { const v = Math.max(0, t - T0 - 0.3), sd = h === 1 ? -1 : 1; fx2("chg" + h, 500, 600, chargeD(h), J(sd * (0.36 * rip + 0.5 * v), 1.2 - 1.5 * v * v, 0.2 + 0.4 * v), 0.62, { rot: sd * (0.25 * rip + 2 * v) }); } const w = t > T0 + 0.1, [L, R] = hk(f, [[2012, [250, 500], [350, 500]], [2032, [120, 270], [480, 270]]]); mx(-0.05, 0, -1.75, 0.92, { L, R, lp: "open", rp: "open", cap: false, k: 33, hop: w ? 34 * Math.abs(Math.sin((t - T0) * 9)) : 0 }); if (w) confetti(24, -1, 2, 3, 3.6); break; }
    case 34: { // people lined up to ride his bus
      const z = -10.4; bus(-3.3, 0, z, 0, { max: "front", open: true, riders: [[-0.5, 1.6, LADY, "lady"], [0.5, 0.6, SUIT, "suit"]] }); const Q: [Outfit, string][] = [[GRAN, "gran"], [SUIT, "suit"], [LADY, "lady"], [WORK, "work"], [GIRL(1), "g1"], [YARD, "yard"], [SAIL, "sail"]]; Q.forEach(([o, k], i) => { if (i === 5) return; const st = Math.abs(Math.sin(t * 5 - i * 0.6)), sc = k === "g1" ? 0.74 : 0.96, zz = -8.2 + i * 0.9 - 0.5 * glide01((t - 69.6 - 0.09 * i) / 0.6) + 0.5; guy(34 + i, o, k, -5.0 - (i % 2 ? 0.85 : 0), 0.18 + 0.05 * st, zz, i % 3 === 0 ? "grin" : i % 3 === 1 ? "smile" : "laugh", i % 2 ? [-0.38, 1.46 + 0.08 * Math.sin(t * 9 + i), "open"] : [-0.2, 1.0, "fist"], i % 3 ? [0.26, 1.0 + 0.05 * st, "fist"] : [0.4, 1.5 + 0.08 * Math.sin(t * 8 + i), "open"], { free: i === 6 ? undefined : i % 2 ? "R" : "L", look: q(0.7 * Math.sin(t * 1.4 + i * 1.8), 4), facing: 0, sc, tilt: 5 * Math.sin(t * 3 + i) }); }); pigeons(5, -0.4, -2, 70.4); confetti(26, 3, 12, 8, 6); break; }
    case 35: { // schoolgirls want his autograph
      bus(1.0, 0, -9.4, 0, { max: null, open: true }); const sg = Math.sin(t * 13); const [L, R] = [[250, 520] as P2, [340 + 14 * sg, 500 + 5 * Math.sin(t * 21)] as P2]; mx(0, 0, -3.4, 1.1, { L, R, lp: "open", hr: "pen", k: 35, lean: 4 * Math.sin(t * 4) }); fx2("book" + (t > 72.9), 220, 240, bookD(t > 72.9), O3(-0.02, 0.98, -3.05), 0.34, { rot: -0.06 }); const swap = t > 73.35;
      const G = (i: number, x: number, z: number, k: number, y: number, e: Expr, l: H2, r: H2, sd: 1 | -1, book: [number, number] | null, signed: boolean, tl = 0) => { const J = guy(44 + i, GIRL(k), "g" + k, x, y, z, e, l, r, { sc: 0.7, look: sd * 0.7, facing: sd, tilt: tl + 6 * Math.sin(t * 6 + i) }); if (book) fx2("bk" + signed, 220, 240, bookD(signed), J(book[0], book[1], 0.18), 0.26, { rot: 0.1 * Math.sin(t * 8 + i) }); };
      const jp = 0.16 * Math.abs(Math.sin(t * 8)), tg = 0.05 * Math.sin(t * 15);
      G(0, -0.78, -2.7, 0, jp, "laugh", [-0.4, 1.5, "open"], [0.4, 1.52, "fist", -1.6], 1, [0.42, 1.68], false); // hops, book up
      G(1, 0.8, -2.75, 1, 0, swap ? "shock" : "smile", swap ? go2(73.35, [-0.44, 1.2, "open", 3.0], [-0.12, 1.16, "open", -1.2]) : [-0.44, 1.2, "open", 3.0], swap ? go2(73.35, [0.3, 0.9], [0.12, 1.18, "open", -1.9]) : [0.3, 0.9], -1, swap ? null : [-0.5, 1.26], false); // holds out a page, then cannot believe it
      G(2, -0.5, -1.85, 2, 0.04 * jp, "grin", [-0.3, 1.0, "fist"], [0.5 + tg, 1.0, "fist", 0], 1, null, false, 10 * Math.sin(t * 7)); // tugs her friend's sleeve
      G(3, 0.42, -1.8, 0, swap ? jp * 0.8 : 0, "proud", [-0.06, 1.0, "fist", 0], [0.08, 0.92, "fist", 3.1], -1, [0, 0.98], true, 8 * Math.sin(t * 4)); // hugs hers
      guy(62, GRAN, "gran", -4.9, 0.18, -9, "smile", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.7 }); guy(63, WORK, "work", -4.3, 0.18, -13, "grin", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.7 }); walker(64, LADY, "lady", O3(-5.4, 0.18, -22 + 1.3 * (t - 72)), 0, 1, "smile"); break; }
    case 36: { // the same company gives him an award
      const T0 = 76.4, u = glide01((t - T0) / 0.4), got = u >= 1; const hx1 = lerp(0.24, -0.12, u); const J = guy(21, BOSS, "boss", 0.64, 0, -1.95, "proud", got ? go2(T0 + 0.5, [-0.4, 1.1], [-0.3, 1.22, "open", 2.4]) : [-0.42 - 0.2 * u, 1.08, "fist", 2.6], got ? [0.02, 1.24, "open", 2.4] : [0.0, 1.06, "fist", 2.8], { look: -0.7, facing: -1, tilt: 4 * Math.sin(t * 4) }); void J; void hx1; const [L, R] = got ? [[196, 560] as P2, [404, 560] as P2] : hk(f, [[2236, [196, 580], [404, 580]], [2276, [150, 460], [450, 460]]]); mx(-0.46, 0, -1.9, 1.06, { L, R, both: got ? "award" : undefined, lp: "open", rp: "open", k: 36, hop: got ? 10 * Math.abs(Math.sin((t - T0) * 7)) : 0 }); if (!got) card(out, "awd", 500, 260, (p) => { p.poly([[14, 14], [486, 14], [486, 246], [14, 246]], "#ffc81a", 15); p.poly([[44, 44], [456, 44], [456, 216], [44, 216]], "#fff3de", 7); word1(p, "SAFE", 250, 96, 84, "#d9352c", "sans-serif", 360); word1(p, "DRIVER", 250, 168, 84, INKC, "sans-serif", 360); }, O3(lerp(0.4, -0.2, u), 1.1, -1.6), 0.5, 0.26); guy(48, PRESS, "press", -1.35, 0, -2.6, "grin", [-0.2, 1.3], [0.2, 1.3], { look: 0.7, facing: 1 }); flashes(3, 0, 1.6, -3.2, 3); guy(49, BUSD(0), "bd0", 1.5, 0, -2.9, "laugh", [-0.12 - 0.08 * Math.sin(t * 16), 1.15, "open", 0], [0.12 + 0.08 * Math.sin(t * 16), 1.15, "open", 3.1], { look: -0.7, facing: -1 }); break; }
    case 37: { // for safe driving
      const k = 6 * Math.sin(t * 5); mx(0, 0, -1.9, 1.1, { L: [160, 590 + k], R: [440, 590 - k], both: "award", k: 37 }); flashes(3, 0, 1.3, -2.8, 2.4); guy(21, BOSS, "boss", 1.0, 0, -2.9, "proud", [-0.14, 1.05, "fist"], [0.14, 1.05, "fist"], { free: "LR", look: -0.6, facing: -1 }); break; }
    case 38: { // sixteen more years
      const z = -18 + 6 * (t - 79.2); bus(-1.7, 0, z, 0, { run: 7, max: "front", riders: [[-0.5, 1.6, GIRL(1), "g1"], [0.55, 0.6, GRAN, "gran"]] }); trail(4, O3(-2.4, 0, z - 4.6), -0.5, 1.1, "240,206,170", -1, 0.8); for (let i = 0; i < 22; i++) { const u = (((t * (0.22 + 0.1 * hh(i, 1)) + hh(i, 2)) % 1) + 1) % 1; card(out, "lf" + (i % 3), 60, 60, leafD(i % 3), O3((hh(i, 3) - 0.5) * 9 + 1.6 * u, 6 * (1 - u) + 0.1, 3 - 9 * hh(i, 4)), 0.16, 0.16 * Math.abs(Math.cos(t * 4 + i)) + 0.02, { rot: t * 2 + i }); } guy(50, GRAN, "gran", -5.7, 0.18, -4.2, "smile", [-0.2, 1.0], [0.4, 1.46 + 0.1 * Math.sin(t * 9), "open"], { look: 0.7, facing: 1 }); guy(66, SUIT, "suit", -5.0, 0.18, -10.5, "grin", [-0.3, 1.0], [0.4, 1.5 + 0.1 * Math.sin(t * 10), "open"], { free: "L", look: 0.7, facing: 1 }); guy(67, GIRL(0), "g0", -5.5, 0.18, -11.6, "laugh", [-0.4, 1.5, "open"], [0.4, 1.5, "open"], { free: "LR", sc: 0.72, look: 0.7 }); walker(68, LADY, "lady", O3(-5.2, 0.18, -17 + 1.3 * (t - 79)), 0, 1, "smile"); break; }
    case 39: { // no detours
      drive({}); const u = clamp01((t - 81.4) / 1.35); fx2("rds", 600, 720, roadsignD, O3(1.95, 0.92, lerp(-5.2, -1.5, u)), 1.1); guy(3, GRAN, "gran", -0.86, -0.26, -1.9, t > 81.9 ? "smile" : "nervous", [-0.12, 0.98], [0.14, 0.98], { free: "LR", look: 0.7, facing: 1 }); break; }
    case 40: { // a reporter asks
      bus(1.4, 0, -8.6, 0, { max: null, open: true }); const [L, R] = hk(f, [[2482, [190, 580], [410, 580]], [2520, [190, 580], [366, 372]], [2560, [160, 520], [440, 500]]]); mx(0.46, 0, -2.4, 1.08, { L, R, rp: t > 84 && t < 85.3 ? "fist" : "open", old: true, k: 40 }); const J = guy(51, PRESS, "press", -0.42, 0, -2.3, ex<Expr>(t, [0, "smile"], [84, "grin"]), [-0.22, 1.04, "fist", 0.2], go2(84.0, [0.2, 1.1, "fist", -0.6], [0.42, 1.2, "fist", -0.4]), { look: 0.8, facing: 1, tilt: 4 * Math.sin(t * 5) }); fx2("pad", 220, 300, padD, J(-0.2, 1.14, 0.18), 0.24, { rot: 0.1 }); guy(65, GIRL(1), "g1", -0.42, 0, -6.6, "grin", [-0.2, 1.0], [0.4, 1.5, "open"], { free: "LR", look: 0.5 }); guy(62, GRAN, "gran", -4.9, 0.18, -9, "smile", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.7 }); guy(63, WORK, "work", -4.3, 0.18, -13, "grin", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.7 }); walker(64, LADY, "lady", O3(-5.4, 0.18, -22 + 1.3 * (t - 82)), 0, 1, "smile"); break; }
    case 41: { // you tell somebody a joke a second time
      bus(1.4, 0, -8.6, 0, { max: null, open: true }); const [L, R] = hk(f, [[2590, [170, 520], [440, 520]], [2606, [170, 520], [456, 420]], [2632, [140, 440], [460, 430]]]); mx(-0.4, 0, -2.2, 1.1, { L, R, lp: "open", rp: t < 87.7 ? "point" : "open", rd: t < 87.7 ? -1.3 : undefined, old: true, k: 41, lean: 4 * Math.sin(t * 3) }); const lol = t > 87.9, PR = guy(51, PRESS, "press", -1.0, 0.05 * (lol ? Math.abs(Math.sin(t * 12)) : 0), -3.9, lol ? "laugh" : t > 87.4 ? "shock" : "smile", [-0.2, 1.04, "fist", 0.2], lol ? [0.12, 0.86, "fist", 2.6] : [0.02 + 0.03 * Math.sin(t * 17), 1.08, "fist", 2.6], { look: 0.7, facing: lol ? 0 : 1, roll: lol ? 0.12 * Math.sin(t * 9) : 0 }); fx2("pad", 220, 300, padD, PR(-0.16, 1.1, 0.18), 0.24, { rot: 0.1 }); guy(65, GIRL(1), "g1", -0.42, 0, -6.6, "grin", [-0.2, 1.0], [0.4, 1.5, "open"], { free: "LR", look: 0.5 }); guy(62, GRAN, "gran", -4.9, 0.18, -9, "smile", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.7 }); guy(63, WORK, "work", -4.3, 0.18, -13, "grin", [-0.2, 1.0], [0.2, 1.0], { free: "LR", look: 0.7 }); walker(64, LADY, "lady", O3(-5.4, 0.18, -22 + 1.3 * (t - 82)), 0, 1, "smile"); break; }
    case 42: { // it is not always so funny... and the sign above him has its own idea
      const d = t < 89.1 ? "BRONX" : t < 89.3 ? "-" : t < 90.75 ? "FLORIDA" : t < 90.95 ? "-" : "BRONX"; bus(-1.65, 0, -7.6, 0, { max: "front", old: true, dest: d, dy: 0.05 * bump(89.2, 0.3) + 0.05 * bump(90.85, 0.3), roll: 0.012 * bump(90.85, 0.3) }); flam(6, -0.1, -2.5, 0.48, true); for (let i = 0; i < 12; i++) { const u = (((t * (0.18 + 0.1 * hh(i, 1)) + hh(i, 2)) % 1) + 1) % 1; card(out, "lf" + (i % 3), 60, 60, leafD(i % 3), O3((hh(i, 3) - 0.5) * 6 + 1.6 * u - 1, 5 * (1 - u) + 0.1, hh(i, 3) < 0.7 ? -9.5 - 3 * hh(i, 4) : 0 - 6 * hh(i, 4)), 0.14, 0.14 * Math.abs(Math.cos(t * 4 + i)) + 0.02, { rot: t * 2 + i }); } break; }
  }
  return out;
};
const bend0 = 0;
