// The Goat Sweden Can't Stop Burning: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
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
const SK = ["#f7d9b8", "#efc49c", "#c98d62", "#e8b88e"];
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
const HOOD: Outfit = { jacket: "#4a3f63", pants: "#342e48", boots: "#1a1620", hat: "beanie", cap: "#3a3250", buttons: "#4a3f63", skin: SK[0], beard: "#3a2a22" };
const KEEP = (v: number): Outfit => [{ jacket: "#fffaf0", pants: "#5a4a50", boots: "#1a1620", hat: "cap", cap: "#fffaf0", hair: "#a0583a", moustache: "#a0583a", buttons: "#c2402e", skin: SK[0], build: "stout" }, { jacket: "#3a7a68", pants: "#3a3a4c", boots: "#1a1620", hat: "hair", hair: "#d8a850", buttons: "#ffe8b0", skin: SK[1] }, { jacket: "#c8703c", pants: "#4a4050", boots: "#1a1620", hat: "fedora", cap: "#7a4a34", hair: "#c8c4cc", moustache: "#c8c4cc", buttons: "#ffe8b0", skin: SK[0] }][v % 3] as Outfit;
const WORK = (v: number): Outfit => ({ jacket: "#f08a30", pants: "#3f4a68", boots: "#4a3028", hat: "helm", cap: "#ffd040", hair: "#5a3424", buttons: "#fff6c8", sash: "#fff27a", skin: SK[v % 4] });
const TC = ["#c2503e", "#3f7a98", "#5a8a5c", "#8a5a98", "#d89a3c"];
const TOWN = (v: number): Outfit => ({ jacket: TC[v % 5], pants: ["#4a4a5c", "#5a4a50"][v % 2], boots: "#2a2230", hat: v % 4 === 3 ? "long" : "beanie", cap: TC[(v + 2) % 5], hair: ["#d8a850", "#5a3424", "#a0583a"][v % 3], buttons: "#fff6dc", skin: SK[v % 4], build: v % 5 === 2 ? "kid" : v % 5 === 4 ? "stout" : "adult" });
const GUARD: Outfit = { jacket: "#2f4a7a", pants: "#263a60", boots: "#1a1620", hat: "cap", cap: "#2f4a7a", hair: "#5a3424", moustache: "#5a3424", belt: "#1a1620", buttons: "#f0c040", skin: SK[1], build: "stout" };
const COP: Outfit = { jacket: "#3a4a68", pants: "#2c3850", boots: "#1a1620", hat: "cap", cap: "#3a4a68", hair: "#c8c4cc", moustache: "#c8c4cc", belt: "#1a1620", buttons: "#f0c040", skin: SK[0] };
const TOUR: Outfit = { jacket: "#e84a5c", pants: "#e8d8b0", boots: "#a8703c", hat: "cap", cap: "#f8f4ec", hair: "#8a8088", buttons: "#ffe27a", skin: SK[1], build: "stout" };
const JAILD: Outfit = { ...TOUR, jacket: "#a8b4bc", pants: "#a8b4bc", hat: "hair", buttons: "#5a6470" };
const STUD: Outfit = { jacket: "#8a5a3c", pants: "#4a5a7a", boots: "#3a2a28", hat: "long", hair: "#6a3f28", moustache: "#6a3f28", buttons: "#f0c040", skin: SK[0] };
const HACK = (v: number): Outfit => ({ jacket: ["#3a5a4c", "#5a3a68"][v % 2], pants: "#2c2a3c", boots: "#1a1620", hat: v % 2 ? "long" : "beanie", cap: "#26262f", hair: "#3a2a2a", buttons: ["#3a5a4c", "#5a3a68"][v % 2], skin: SK[v % 2 ? 0 : 3] });
const SHADY: Outfit = { jacket: "#54505e", pants: "#3e3c4a", boots: "#1a1620", hat: "fedora", cap: "#3e3c4a", hair: "#2a2230", moustache: "#2a2230", buttons: "#54505e", sash: undefined, skin: SK[1] };
const SANTA: Outfit = { jacket: "#d8262e", pants: "#d8262e", boots: "#1e1e1e", hat: "santa", beard: "#f8f6f0", moustache: "#f8f6f0", belt: "#1e1e1e", buttons: "#f8f6f0", build: "stout", skin: "#f2c8a8" };
// ---- drawings of this story ----
const flake = (p: Pen) => p.ell(16, 16, 12, 12, "rgba(255,255,255,0.95)", 0);
const fire = (ph: number) => (p: Pen) => { const f = (s: number, c: string, o: number) => { const w = (k: number) => 26 * Math.sin(ph * 6.283 + k + o); p.g.fillStyle = c; const g = p.g; g.beginPath(); g.moveTo(200, 392); g.bezierCurveTo(200 - 120 * s, 392, 200 - 176 * s + w(1), 300, 200 - 80 * s + w(2), 380 - 210 * s); g.quadraticCurveTo(200 - 40 * s, 380 - 170 * s, 200 + w(3), 380 - 350 * s); g.quadraticCurveTo(200 + 50 * s, 380 - 190 * s, 200 + 96 * s + w(4), 380 - 230 * s); g.bezierCurveTo(200 + 176 * s + w(5), 300, 200 + 120 * s, 392, 200, 392); g.fill(); }; f(1.04, "#a82c24", 0); f(0.96, "#f0602c", 0); f(0.7, "#ffa63c", 1); f(0.42, "#fff0a0", 2); };
const blast = (k: number) => (p: Pen) => { const R = (r: number, c: string, o: number, s: number) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + s, d = r * (0.72 + 0.12 * Math.sin(i * 2.3 + s + k)); p.ell(300 + d * Math.cos(a), 300 + d * Math.sin(a) * 0.92, r * 0.5 + o, r * 0.5 + o, c, 0); } p.ell(300, 300, r * 0.86 + o, r * 0.86 + o, c, 0); }; R(190, INKC, 11, 0); R(190, "#e8502c", 0, 0); R(148, "#ff9a34", 0, 0.4); R(98, "#ffe27a", 0, 0.9); R(48, "#fffdf0", 0, 1.2); };
const conf = (k: number) => (p: Pen) => p.poly([[6, 10], [34, 6], [30, 34], [10, 30]], ["#f0c040", "#e8544a", "#4a9ad0", "#6ac080"][k % 4], 5);
/** the gingerbread man: v 0 shifty, 1 shocked */
const ginger = (v: number, ar: number) => (p: Pen) => { const g = p.g, c = "#b8703a", ic = "#fff6e4"; const limb = (a: P2, b: P2, w: number) => { p.stroke([a, b], w + 22, INKC); }; const li2 = (a: P2, b: P2, w: number) => { p.stroke([a, b], w, c); };
  const L: [P2, P2, number][] = [[[200, 300], [74, 250 - 90 * ar], 74], [[200, 300], [326, 250 - 60 * ar], 74], [[175, 420], [130, 560], 84], [[225, 420], [270, 560], 84]]; for (const [a, b, w] of L) limb(a, b, w); p.ell(200, 360, 101, 121, INKC, 0); p.ell(200, 150, 125, 121, INKC, 0); for (const [a, b, w] of L) li2(a, b, w); p.ell(200, 360, 90, 110, c, 0); p.ell(200, 150, 114, 110, c, 0); g.save(); g.globalAlpha = 0.3; p.ell(236, 370, 50, 90, "#7a4420", 0); g.restore(); p.ell(200, 150, 114, 110, c, 0);
  const zig = (pts: P2[]) => p.stroke(pts, 9, ic); zig([[96, 206 - 76 * ar], [84, 226 - 80 * ar], [104, 240 - 76 * ar], [92, 262 - 74 * ar]]); zig([[304, 206 - 50 * ar], [316, 226 - 50 * ar], [296, 240 - 50 * ar], [308, 262 - 50 * ar]]); zig([[104, 534], [122, 520], [140, 538], [160, 526]]); zig([[240, 526], [260, 538], [278, 520], [296, 534]]); for (const y of [308, 358, 408]) p.ell(200, y, 14, 14, ["#e8404a", "#5ac080", "#e8404a"][Math.round((y - 308) / 50)], 5);
  for (const d of [-1, 1]) { p.ell(200 + d * 42, 138, 26, v ? 32 : 26, ic, 7); p.ell(200 + d * 42 + (v ? 0 : 10), v ? 138 : 142, 10, 11, INKC, 0); p.stroke([[200 + d * 70, v ? 82 : 100], [200 + d * 24, v ? 86 : 112]], 9, ic); } if (v) p.ell(200, 210, 20, 24, INKC, 0); else p.stroke([[158, 206], [180, 216], [204, 208], [226, 218], [244, 206]], 9, ic); for (const d of [-1, 1]) p.ell(200 + d * 84, 184, 15, 11, "#d8905a", 0); };
const gingerSil = (p: Pen) => { const K = "#1d1a2c"; for (const [a, b, w] of [[[200, 300], [74, 250], 96], [[200, 300], [326, 250], 96], [[175, 420], [130, 560], 106], [[225, 420], [270, 560], 106]] as [P2, P2, number][]) p.stroke([a, b], w, K); p.ell(200, 360, 101, 121, K, 0); p.ell(200, 150, 125, 121, K, 0); };
/** a jackdaw: pose 0..5 wings (flying), 9 perched, 10 pecking; fat 0..1 */
const daw = (ph: number, fat: number) => (p: Pen) => { const bk = "#3a3a48", gr = "#8a90a0", w = 46 + 30 * fat, h = 40 + 34 * fat, up = ph < 9 ? 70 * Math.sin((ph / 6) * 6.283) : 0, pk = ph === 10 ? 1 : 0; const by = 150; p.poly([[70 - 26 * fat, by - 8], [6, by + 14], [10, by + 34], [80, by + 24]], bk, 9); if (ph >= 9) for (const x of [118, 144]) p.stroke([[x, by + h - 8], [x, by + h + 26], [x + 16, by + h + 26]], 8, "#e8a040");
  p.ell(130, by, w, h, bk, 9); p.ell(136, by + h * 0.35, w * 0.62, h * 0.5, "#5a5e70", 0); if (ph < 9) p.poly([[108, by - 10], [150, by - 12], [120, by - 10 - up], [62, by - 14 - up * 1.25], [78, by - 4 - up * 0.5]], "#2c2c3a", 9); else p.poly([[92, by - 14], [150, by - 6], [128, by + 20], [70, by + 22]], "#2c2c3a", 8);
  const hx = 176 + 12 * fat + 16 * pk, hy = by - 44 - 16 * fat + 78 * pk; p.ell(hx, hy, 33, 31, bk, 9); p.ell(hx - 14, hy + 4, 16, 20, gr, 0); p.poly(pk ? [[hx + 10, hy + 22], [hx + 34, hy + 8], [hx + 44, hy + 58]] : [[hx + 26, hy - 10], [hx + 74, hy + 6], [hx + 26, hy + 14]], "#e8a040", 7); p.ell(hx + 8, hy - 4, 11, 11, "#fffdf0", 4); p.ell(hx + 11, hy - 3, 5, 5, INKC, 0); if (fat > 0.5) p.stroke([[hx - 2, hy - 17], [hx + 22, hy - 13]], 6, INKC); };
/** the shopkeepers' drawing: a small goat, then a goat too big for the sheet's shop */
const goatInk = (p: Pen, x: number, y: number, s: number) => { const g = p.g; g.save(); g.translate(x, y); g.scale(s, s); const c = "#e8b444"; for (const [a, b] of [[-60, -44], [44, 60]] as const) for (const k of [a, b]) p.stroke([[k, 20], [k + (k < 0 ? -4 : 4), 110]], 22, INKC); for (const [a, b] of [[-60, -44], [44, 60]] as const) for (const k of [a, b]) p.stroke([[k, 20], [k + (k < 0 ? -4 : 4), 106]], 12, c); p.ell(0, 0, 88, 40, c, 7); p.poly([[56, -14], [84, -84], [124, -70], [92, 14]], c, 7); p.ell(118, -84, 44, 25, c, 7); p.stroke([[96, -102], [92, -140], [60, -156], [26, -138]], 20, INKC); p.stroke([[96, -102], [92, -140], [60, -156], [26, -138]], 9, c); p.poly([[118, -64], [138, -66], [122, -28]], c, 6); p.ell(120, -92, 6, 6, INKC, 0); for (const k of [-40, 0, 40]) p.stroke([[k, -36], [k, 36]], 10, "#c2402e"); g.restore(); };
const plan = (k: number) => (p: Pen) => { const H = 400 + 490 * k, w = 250 + 186 * k, b = 906; p.poly([[450 - w, b - H], [450 + w, b - H], [450 + w, b], [450 - w, b]], "#fffaf0", 14); p.stroke([[450 - w + 24, b - 40], [450 + w - 24, b - 40]], 7, INKC); const s = 0.95 + 1.9 * k; const hx = 450 - w + 46; p.poly([[hx, b - 40], [hx, b - 120], [hx + 36, b - 156], [hx + 72, b - 120], [hx + 72, b - 40]], "#d8706a", 7); goatInk(p, 480 - 45 * k, b - 40 - 110 * s, s); };
const calen = (p: Pen) => { p.poly([[14, 14], [386, 14], [386, 446], [14, 446]], "#fffaf0", 13); p.poly([[14, 14], [386, 14], [386, 150], [14, 150]], "#c2402e", 13); label(p, "1966", 200, 84, 116, "#fffaf0", "Georgia, serif", 330); for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) p.poly([[46 + x * 54, 184 + y * 62], [82 + x * 54, 184 + y * 62], [82 + x * 54, 220 + y * 62], [46 + x * 54, 220 + y * 62]], y === 3 && x > 3 ? "#e8b040" : "#d8d0c8", 0); };
const tapeM = (p: Pen) => { p.poly([[14, 10], [166, 10], [166, 1290], [14, 1290]], "#ffd23c", 14); for (let i = 1; i < 26; i++) { const y = 1290 - i * 49; p.stroke([[20, y], [i % 5 ? 60 : 96, y]], i % 5 ? 6 : 11, INKC); } const g = p.g; g.save(); g.translate(122, 420); g.rotate(-Math.PI / 2); label(p, "43 FEET", 0, 0, 74, "#c2302a", "sans-serif", 500); g.restore(); };
const lighter = (ph: number) => (p: Pen) => { p.poly([[40, 100], [100, 100], [100, 220], [40, 220]], "#4a9ad0", 10); p.poly([[46, 76], [94, 76], [94, 102], [46, 102]], "#c8d0d8", 8); const w = 6 * Math.sin(ph * 6.283); p.poly([[70 + w, 4], [92, 46], [70, 76], [48, 46]], "#ff9a34", 8); p.poly([[70 + w * 0.5, 34], [80, 54], [70, 70], [60, 54]], "#fff0a0", 0); };
const matchD = (ph: number, lit: boolean) => (p: Pen) => { p.stroke([[80, 90], [80, 260]], 24, INKC); p.stroke([[80, 90], [80, 260]], 12, "#e8c890"); if (lit) { const w = 9 * Math.sin(ph * 6.283); p.poly([[80 + w, 4], [122, 66], [106, 112], [54, 112], [38, 66]], "#f0602c", 9); p.poly([[80 + w * 0.6, 40], [100, 78], [80, 108], [60, 78]], "#ffe27a", 0); } else p.ell(80, 88, 15, 18, "#c2402e", 7); };
const arrowD = (ph: number) => (p: Pen) => { p.stroke([[40, 150], [470, 150]], 28, INKC); p.stroke([[40, 150], [470, 150]], 13, "#c89050"); for (const d of [-1, 1]) p.poly([[36, 150], [6, 150 + d * 44], [70, 150 + d * 44], [104, 150]], "#e8544a", 8); const w = (k: number) => 20 * Math.sin(ph * 6.283 + k); p.poly([[560, 150], [520, 206], [440, 212], [330, 190 + w(1)], [250, 160 + w(2)], [340, 142 + w(3)], [300, 96 + w(4)], [430, 92], [520, 100]], "#f0602c", 9); p.poly([[546, 150], [510, 184], [450, 186], [370, 160 + w(2)], [450, 118], [510, 122]], "#ffd050", 0); p.ell(500, 150, 26, 18, "#fff6c8", 0); };
const caseD = (p: Pen) => { p.poly([[20, 20], [380, 20], [380, 190], [20, 190]], "#7a4a34", 13); p.poly([[40, 40], [360, 40], [360, 176], [40, 176]], "#3a2a34", 6); p.poly([[14, 196], [386, 196], [386, 296], [14, 296]], "#8a5a3c", 13); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = 52 + i * 78, y = 132 + j * 36 - 30; p.poly([[x, y], [x + 66, y], [x + 66, y + 62], [x, y + 62]], "#8ab87a", 6); p.poly([[x + 24, y], [x + 42, y], [x + 42, y + 62], [x + 24, y + 62]], "#fff6dc", 4); } };
const clipb = (k: number) => (p: Pen) => { p.poly([[14, 30], [286, 30], [286, 386], [14, 386]], "#a8703c", 12); p.poly([[36, 56], [264, 56], [264, 366], [36, 366]], "#fffaf0", 6); p.poly([[100, 14], [200, 14], [200, 62], [100, 62]], "#b8c0c8", 8); for (let i = 0; i < 3; i++) { const y = 120 + i * 88; p.poly([[60, y - 26], [112, y - 26], [112, y + 26], [60, y + 26]], "#fffaf0", 7); p.stroke([[136, y], [240, y]], 11, "#a8a0b0"); if (k > i) p.stroke([[66, y - 4], [84, y + 20], [124, y - 34]], 15, "#3a9a5c"); } };
/** a monitor's picture: 0 the goat, 1 static, 2 fire */
const screen = (m: number, ph: number) => (p: Pen) => { p.poly([[8, 8], [392, 8], [392, 292], [8, 292]], m === 1 ? "#b8bcc8" : "#2f4a6a", 12); const g = p.g; g.save(); g.beginPath(); g.rect(14, 14, 372, 272); g.clip(); if (m === 1) { for (let i = 0; i < 90; i++) { g.fillStyle = hh(i, ph + 1) > 0.5 ? "#4a4e5c" : "#f0f2f8"; g.fillRect(14 + 372 * hh(i, ph + 2), 14 + 272 * hh(i, ph + 3), 20 + 50 * hh(i, ph + 4), 9); } } else { g.fillStyle = "#e0e8f4"; g.fillRect(14, 214, 372, 80); goatInk(p, 176, 150, 0.82); g.fillStyle = "#e8404a"; g.beginPath(); g.arc(44, 46, 11, 0, 7); g.fill(); } g.restore(); };
/** the hut window: night square with the goat; on = the fire's flicker phase or -1 */
const winView = (on: number) => (p: Pen) => { const g = p.g; g.fillStyle = "#1f2c50"; g.fillRect(0, 0, 640, 580); if (on >= 0) { const gr = g.createRadialGradient(320, 330, 20, 320, 330, 380); gr.addColorStop(0, "#ffb040"); gr.addColorStop(0.55, "#d8502c"); gr.addColorStop(1, "#4a2440"); g.fillStyle = gr; g.fillRect(0, 0, 640, 580); } for (const [x, w, h] of [[0, 130, 210], [130, 110, 260], [410, 120, 240], [530, 120, 200]] as const) { g.fillStyle = on >= 0 ? "#4a2438" : "#16203c"; g.fillRect(x, 470 - h, w, h); g.fillStyle = "#ffcf70"; for (let i = 0; i < 3; i++) g.fillRect(x + 20 + i * 32, 500 - h + (i % 2) * 46, 16, 24); } g.fillStyle = on >= 0 ? "#e89a70" : "#8a9cc4"; g.fillRect(0, 460, 640, 120); if (on >= 0) { g.save(); g.translate(60, 0); g.scale(1.3, 1.24); fire(on)(p); g.restore(); goatInk(p, 300, 330, 1.25); g.save(); g.translate(170, 190); g.scale(0.72, 0.72); fire((on + 0.4) % 1)(p); g.restore(); } else goatInk(p, 300, 330, 1.25);
  g.fillStyle = "#fff4dc"; g.fillRect(310, 0, 20, 580); g.fillRect(0, 280, 640, 18); p.poly([[6, 6], [634, 6], [634, 574], [6, 574]], null, 16); };
const tally = (n: number) => (p: Pen) => { for (let i = 0; i < n; i++) { const g5 = Math.floor(i / 5), k = i % 5, x = 40 + (g5 % 2) * 200, y = 30 + Math.floor(g5 / 2) * 130; if (k < 4) p.stroke([[x + k * 34, y], [x + k * 34 + 4, y + 90]], 11, "#f4f0e8"); else p.stroke([[x - 16, y + 74], [x + 122, y + 14]], 11, "#f4f0e8"); } };
const phoneF = (p: Pen) => { p.poly([[10, 10], [110, 10], [110, 210], [10, 210]], "#2c2a3c", 10); p.poly([[22, 30], [98, 30], [98, 186], [22, 186]], "#a8d8f0", 0); };
const camera35 = (p: Pen) => { p.poly([[14, 40], [186, 40], [186, 140], [14, 140]], "#3a3a48", 11); p.poly([[64, 16], [136, 16], [136, 42], [64, 42]], "#3a3a48", 9); p.ell(100, 92, 40, 40, "#c8d0d8", 9); p.ell(100, 92, 22, 22, "#4a7a98", 5); };
const bunting = (p: Pen) => { p.stroke([[4, 20], [250, 60], [500, 70], [750, 60], [996, 20]], 9, INKC); for (let i = 0; i < 11; i++) { const x = 50 + i * 90, y = 22 + 48 * (1 - ((x - 500) / 500) ** 2); p.poly([[x - 32, y], [x + 32, y], [x, y + 78]], ["#e8544a", "#ffd050", "#4a9ad0", "#6ac080"][i % 4], 8); } };
const num50 = (p: Pen) => { const g = p.g; g.font = "bold 300px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 40; g.strokeText("50", 220, 180); g.strokeStyle = "#fffaf0"; g.lineWidth = 14; g.strokeText("50", 220, 180); g.fillStyle = "#e8404a"; g.fillText("50", 220, 180); };
const snowLump = (p: Pen) => { for (const [x, y, r] of [[80, 110, 60], [150, 80, 74], [230, 110, 62], [160, 140, 70]] as const) p.ell(x, y, r + 9, r * 0.8 + 9, "#9ab0d0", 0); for (const [x, y, r] of [[80, 110, 60], [150, 80, 74], [230, 110, 62], [160, 140, 70]] as const) p.ell(x, y, r, r * 0.8, "#f4f8fe", 0); };
const sun = new THREE.Vector3(), EU = new THREE.Euler();
type GO = { k?: Kind; c?: string; look?: V3; shut?: 0 | 1 | 2; brow?: number; bl?: number; ps?: number; hat?: boolean; s?: number; roll?: number; pitch?: number; noEyes?: boolean };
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
  const O3 = (x: number, y: number, z: number) => at3(s.set, x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
  const snowfall = (n: number, k0 = 1) => { for (let k = 0; k < n; k++) { const d = 1.8 + 13 * hh(k, 41), sx = (hh(k, 42) - 0.5) * d * 1.1, y = 5.5 - (((hh(k, 43) * 9 + t * (0.7 + 0.5 * hh(k, 44))) % 9 + 9) % 9), sz = (0.03 + 0.03 * hh(k, 47)) * k0; card(out, "flk", 32, 32, flake, [cam.pos.x + FW.x * d + cam.right.x * (sx + 0.25 * Math.sin(t * 1.1 + k)), cam.pos.y + y, cam.pos.z + FW.z * d + cam.right.z * (sx + 0.25 * Math.sin(t * 1.1 + k))], sz * (0.6 + 0.16 * d), sz * (0.6 + 0.16 * d), { soft: true }); } };
  const puff = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.9; if (u > 0 && u < 1) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.62; card(out, `pf${key}${q(u, 8)}${k}`, 400, 300, smokeDraw((k % 5) + 1, q(0.9 * (1 - u), 10), "240,245,252"), [at[0] + w * Math.sin(a) * (0.4 + u), at[1] + w * 0.25 * (0.3 + u), at[2] + 0.2 + 0.1 * k], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); } };
  const flame = (at: V3, w: number, sd = 0) => { const ph = PH(t + sd * 0.31, 2.4, 8); fx2(`fi${ph}`, 400, 400, fire(ph), [at[0], at[1] + w * 0.45, at[2]], w); };
  const embers = (n: number, at: V3, w: number, hgt: number) => { for (let k = 0; k < n; k++) { const u = (((t * (0.5 + 0.4 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "emb", 32, 32, (p) => p.ell(16, 16, 11, 11, "#ffc860", 0), [at[0] + (hh(k, 7) - 0.5) * w * (0.5 + u) + 0.5 * Math.sin(t * 3 + k), at[1] + hgt * u, at[2] + (hh(k, 8) - 0.5) * 3], 0.16 * (1 - u) + 0.03, 0.16 * (1 - u) + 0.03, { soft: true }); } };
  // ---- the goat: its body, googly eyes that look at a point in the world, brows, a party hat ----
  const GP = TT.GOATP;
  const loc = (at: V3, yaw: number, o: GO, x: number, y: number, z: number): V3 => { const v = new THREE.Vector3(x, y, z).multiplyScalar(o.s ?? 1); EU.set(o.pitch ?? 0, yaw, o.roll ?? 0, "YXZ"); v.applyEuler(EU); return [at[0] + v.x, at[1] + v.y, at[2] + v.z]; };
  const goat = (at: V3, yaw: number, o: GO = {}) => { const s2 = o.s ?? 1; veh(o.k ?? "goat", o.c ?? "", at, yaw, { s: s2, roll: o.roll, pitch: o.pitch }); if (o.noEyes) return;
    const auto = (((t + 0.4) % 2.6) + 2.6) % 2.6 < 0.1, tgt = o.look ?? [cam.pos.x, cam.pos.y, cam.pos.z], ch = o.c === "char";
    for (const [n, sd] of [[1, 1], [2, -1]] as const) { const e = loc(at, yaw, o, GP.eye[0], GP.eye[1], sd * GP.eye[2]), cl = auto || (o.shut ?? 0) === 2 || o.shut === n; veh("ball", cl ? (ch ? "#5e4034" : "#e0a83c") : "#fffdf4", e, yaw, { s: GP.er * s2 * (cl ? 1.02 : 1) });
      const d = new THREE.Vector3(tgt[0] - e[0], tgt[1] - e[1], tgt[2] - e[2]).normalize(), tc = new THREE.Vector3(cam.pos.x - e[0], cam.pos.y - e[1], cam.pos.z - e[2]).normalize(), pr = 0.21 * (o.ps ?? 1), pd = (0.5 - pr) * s2; d.addScaledVector(tc, 0.75).normalize(); if (!cl) veh("ball", "#241726", [e[0] + d.x * pd, e[1] + d.y * pd, e[2] + d.z * pd], yaw, { s: pr * s2 }); else { const f = loc(at, yaw, o, GP.eye[0] + 0.43, GP.eye[1] - 0.06, sd * GP.eye[2]); veh("brow", "#241726", f, yaw + Math.PI / 2, { s: 0.6 * s2, sy: 0.6 }); }
      const b2 = loc(at, yaw, o, GP.eye[0] + 0.2, GP.eye[1] + 0.56 - (o.bl ?? 0), sd * (GP.eye[2] + 0.02)); veh("brow", ch ? "#241a22" : "#8a5a1e", b2, yaw + Math.PI / 2, { s: 0.86 * s2, roll: -sd * (o.brow ?? 0) }); }
    if (o.hat) veh("hat", "", loc(at, yaw, o, 2.45, 10.25, 0), yaw, { s: s2, roll: 0.12 }); };
  /** the goat on fire: k 0..1 how far it has caught */
  const blaze = (at: V3, yaw: number, k: number, sm = true) => { if (k <= 0.02) return; const pts: [number, number, number, number, number][] = [[-1.9, 0, 0.9, 3.2, 0], [1.9, 0, 0.9, 3.0, 0.05], [-2.2, 5.6, 0.4, 5.4, 0.1], [0.2, 6.2, 1.0, 6.2, 0], [2.2, 4.6, 1.2, 3.6, 0.15], [-0.2, 10.6, 0, 4.0, 0.35], [2.2, 10.7, -0.5, 3.4, 0.3], [-3.2, 0, 0, 3.4, 0.2], [0, 2.6, -0.8, 5.0, 0.2], [2.0, 7.4, 1.3, 3.0, 0.2]]; pts.forEach(([x, y, z, w, d], i2) => { const kk = smooth((k - d) / 0.55); if (kk < 0.05) return; const p = loc(at, yaw, {}, x, y, z), dn = i2 === 5 || i2 === 6 || i2 === 7 || i2 === 8 ? -0.9 : 1.75; flame([p[0] - FW.x * dn, p[1], p[2] - FW.z * dn], w * kk * (1 + 0.05 * Math.sin(t * 13 + i2)), i2); }); glowAt([at[0] + FW.x * 4, at[1] + 7, at[2] + FW.z * 4], 24 * k); embers(Math.round(26 * k), [at[0], at[1] + 3, at[2] + 1.5], 9, 13); if (sm) smoke("bz", [at[0], at[1] + 11.5, at[2] - 1.5], 7, 2.4, 6 * k, 8, 3, 0, "74,58,72", 0.75); };
  const boomAt = (at: V3, t0: number, r: number, sd = 0, fl = true) => { const u = t - t0; if (u < 0 || u > 2.6) return;
    const fa = q(clamp01(1 - (u - 0.05) / 0.24), 10); if (fl && fa > 0.02) fx2(`brst${fa}`, 400, 400, (p) => { p.g.save(); p.g.globalAlpha = fa; burst(p); p.g.restore(); }, at, r * 2.2, { soft: true });
    if (u < 0.62) { const k = q(u, 15), s2 = r * (0.35 + 0.65 * smooth(u / 0.18)) * (u > 0.4 ? 1 - (u - 0.4) / 0.24 : 1); if (s2 > 0.1) fx2(`bl${Math.floor(k * 8)}`, 600, 600, blast(Math.floor(k * 8)), [at[0], at[1] + 0.35 * r * u, at[2] + 0.55], s2, { rot: 0.5 * u }); }
    for (let k = 0; k < 9; k++) { const a = -0.3 + (k / 8) * 3.74, v = r * (1.2 + 0.7 * hh(k, sd + 3)), y = at[1] + v * Math.sin(a) * u - 5 * u * u; if (y > -0.2 && u < 1.6) fx2(`db${k % 3}`, 100, 100, (p) => p.poly([[14, 40], [80, 16], [90, 52], [30, 84]], ["#c87848", "#5a4650", "#e8b060"][k % 3], 9), [at[0] + v * Math.cos(a) * u * 0.8, y, at[2] + 0.6 + u], 0.09 * r, { rot: 7 * u + k }); }
    if (u > 0.25) for (let k = 0; k < 6; k++) { const v = u - 0.25 - k * 0.06, al = q(0.85 * clamp01(v * 5) * clamp01((2.35 - v) / 1.2), 10); if (al > 0.02) card(out, `bs${k}${al}`, 400, 300, smokeDraw(k + 1, al, "70,58,72"), [at[0] + r * (0.42 * Math.sin(k * 2.2) * (0.5 + v)), at[1] + r * (0.1 + 0.34 * k * 0.4 + 0.42 * v), at[2] - 0.2 - 0.1 * k], r * (0.5 + 0.35 * v), r * 0.4 * (0.9 + 0.6 * v), { soft: true }); } };
  const daws = (at: V3, w: number, ph: number, fat: number, flip = false, rot = 0) => { fx2(`dw${ph}${q(fat, 4)}`, 270, 270, daw(ph, q(fat, 4)), at, w, { rot }); if (flip) { const f = out.fx[out.fx.length - 1]; f.w = -f.w; } };
  const G0 = O3(0, 0, 0), GY = TT.GY, flap = (k: number, r = 3.2) => Math.floor((((t * r + hh(k, 9)) % 1) + 1) % 1 * 6);
  const wv = (k: number, r = 8) => q(0.72 + 0.22 * Math.sin(t * r + k * 1.7), 6), ht = (k: number, a = 5, r = 5) => q(a * Math.sin(t * r + k * 1.3), 4);
  const TN = (v: number, at: V3, fo: FrontOpts) => P(60 + v, TOWN(v), `tn${v}`, at, fo);
  const match = (at: V3, lit: boolean, w = 0.26) => { const ph = PH(t, 3, 6); tool(`mt${lit ? ph : "x"}`, 160, 270, matchD(ph, lit), at, w, 0.1, 80, 240); if (lit) glowAt(near(at, 0.42, 1.5, 0.05), 1.1); };
  switch (id) {
    case 1: { // hook: the crane lowers the head
      const y = 6.2 * (1 - glide01((t + 0.35) / 2.3)), sq = t > 1.95 ? 0.35 * Math.exp(-(t - 1.95) * 6) * Math.sin((t - 1.95) * 30) : 0, on = t > 1.92; veh("goatB", "", G0, GY); goat(O3(0, y + sq * 0.4, 0), GY, { k: "goatH", brow: on ? 0 : 0.35, look: on ? undefined : O3(3, 0, 6) });
      veh("crane", "", O3(-6.2, 0, -2.6), -0.46); const ty = 17.4, hy = 12.6 + y; veh("rope", "", O3(1.12, hy, 1.02), 0, { sy: Math.max(0.1, ty - hy) });
      if (on) puff("hd", O3(1.6, 7.4, 3.6), 1.95, 2.6); for (let k = 0; k < 10; k++) { const u = t - 1.95; if (u > 0 && u < 1) fx2("stw", 60, 20, (p) => p.stroke([[6, 10], [54, 10]], 8, "#f0c050"), O3(1.6 + (hh(k, 3) - 0.5) * 5 * (0.5 + u), 7.6 + 3 * hh(k, 4) * u - 7 * u * u, 3.8), 0.4, { rot: 6 * u + k }); }
      P(40, WORK(0), "wk0", O3(3.9, 0, 12.2), stand(ex<Expr>(t, [0, "stern"], [1.95, "laugh"]), { wave: q(0.75 + 0.22 * Math.sin(t * 9), 6), facing: -1, headTilt: ht(0) })); walker(41, WORK(1), "wk1", O3(-3.6 + 0.9 * t, 0, 9.5), 1, 0, "smile", 1.6); P(42, WORK(2), "wk2", O3(-0.4, 0, 8.0), stand(on ? "grin" : "shock", { wave: on ? wv(2) : 0.6, headTilt: ht(2) })); veh("log", "", O3(6.0, 0.34, 7.6), 0.3); veh("log", "", O3(6.4, 0.34, 8.4), 0.1); veh("log", "", O3(6.2, 0.98, 8.0), 0.2); snowfall(26); break;
    }
    case 2: { // the giant face, the tiny town
      goat(G0, GY, { look: t < 3.0 ? O3(4, 0, 9) : undefined, brow: 0.1 }); const J = (k: number) => 0.18 * Math.abs(Math.sin(t * 7 + k)); for (const [k, x, z] of [[0, 1.8, 8.6], [1, 3.4, 9.4], [2, 5.2, 8.0], [3, 6.6, 6.0], [4, -0.2, 8.9], [5, 7.8, 3.8], [6, 4.6, 10.2]] as const) TN(k, O3(x, J(k) * (k % 2), z), stand(k % 3 === 1 ? "laugh" : "shock", { wave: wv(k), headTilt: ht(k) })); snowfall(30); break;
    }
    case 3: case 38: { // the match in the dark
      const L3 = id === 3, lit = L3 ? t > 4.3 : t > 75.3 && t < 76.93, at = O3(0.42, 0, 13.0), t2 = t - TT.T_RID;
      if (L3) { goat(G0, GY, { look: O3(1.4, 1.6, 12.6), brow: 0.42, bl: 0.12 }); P(1, HOOD, "hood", at, stand(ex<Expr>(t, [0, "nervous"], [4.35, "grin"]), { wave: 0.8, headTilt: ht(0, 4, 4), facing: -1 })); match(at, lit, 0.24); }
      else { const wk = t > 78.35 && t < 79.35, sl = clamp01((t - 76.5) / 0.42), hit = t > 76.92; goat(G0, GY, { look: t < 77.4 ? O3(1.4, 1.6, 12.6) : undefined, brow: t < 76.4 ? 0.42 : wk ? -0.1 : 0.05, bl: 0.1, shut: wk ? 1 : 0, roll: 0.03 * Math.sin(t * 2) * (t2 > 0.9 ? 1 : 0) });
        if (!hit) { P(1, HOOD, "hood", at, stand(ex<Expr>(t, [0, "grin"], [76.55, "shock"]), { wave: 0.8, headTilt: ht(0, 4, 4), facing: -1 })); match(at, lit, 0.24); } else { P(1, HOOD, "hood", at, stand("dazed", { wave: 0.1 })); }
        if (t > 76.5 && !hit) fx2("lump", 310, 220, snowLump, O3(lerp(3.2, 0.42, sl), lerp(8.6, 1.9, sl * sl), lerp(4, 13.2, sl)), 1.5); if (hit) { fx2("lump", 310, 220, snowLump, O3(0.42, 1.15, 13.35), 1.5); fx2("lump", 310, 220, snowLump, O3(0.42, 0.42, 13.38), 1.9); } puff("sn", O3(0.42, 1.2, 13.4), 76.92, 1.3); }
      snowfall(40, 1.1); break;
    }
    case 4: { // ablaze
      goat(G0, GY, { c: "char", brow: -0.4, ps: 0.7, look: O3(8 * Math.sin(t * 9), 9, 14) }); blaze(G0, GY, 1); for (const [k, x, z, d] of [[0, -4.4, 11.5, -1], [1, 4.2, 12.2, 1], [5, -2.8, 9.4, -1], [3, 5.4, 9.8, 1]] as const) walker(60 + k, TOWN(k), `tn${k}`, O3(x + d * 1.4 * (t - 5.4), 0, z), d, 0.3, "shock", 2.8, { wave: 0.85 }); break;
    }
    case 5: { // 1966: three shopkeepers
      wall("cal", 400, 460, calen, R0(0.84, 2.42, -3.78), 0.52); for (const [k, x, e] of [[0, -0.62, "sad"], [1, 0.0, "tired"], [2, 0.62, "stern"]] as const) P(10 + k, KEEP(k), `kp${k}`, R0(x, 0, -2.95), stand(ex<Expr>(t, [0, e as Expr], [8.6 + 0.15 * k, k === 1 ? "whistle" : "nervous"]), { wave: k === 1 ? q(0.45 + 0.12 * Math.sin(t * 5), 6) : 0.12, headTilt: ht(k, 5, 2.4) })); motes(16, R0(0, 0, 0)[0], 1.7, R0(0, 0, -1.6)[2], 3.4); { const x = R0(1.0 - 0.75 * (t - 7), 1.03, -1.75); fx2("cat", 260, 170, (p) => { const w = 10 * Math.sin(t * 6); p.stroke([[50, 90], [22, 60 + w], [34, 24]], 24, INKC); p.stroke([[50, 90], [22, 60 + w], [34, 24]], 13, "#5a5664"); for (const x2 of [70, 96, 160, 186]) p.stroke([[x2, 110], [x2 + 8 * Math.sin(t * 9 + x2), 156]], 20, INKC); for (const x2 of [70, 96, 160, 186]) p.stroke([[x2, 110], [x2 + 8 * Math.sin(t * 9 + x2), 154]], 11, "#5a5664"); p.ell(128, 98, 76, 34, "#5a5664", 8); p.poly([[186, 40], [190, 10], [208, 30], [228, 10], [234, 42]], "#5a5664", 7); p.ell(210, 62, 34, 30, "#5a5664", 8); p.ell(204, 58, 5, 6, "#ffe27a", 0); p.ell(224, 58, 5, 6, "#ffe27a", 0); }, [x[0], x[1] + 0.13, x[2]], 0.44); out.fx[out.fx.length - 1].w *= -1; out.fx[out.fx.length - 1].key += q((t * 1.4) % 1, 12); } break;
    }
    case 6: { // a bigger drawing
      const k = q(glide01((t - TT.T_BIG + 0.12) / 0.3), 12), H = 0.8, W = (H * 900) / 920; fx2(`pl${k}`, 900, 920, plan(k), R0(0, 1.0 + H / 2 + 0.02 * Math.sin(t * 6) * (t > 11.2 ? 1 : 0.3), -2.0), W, { yaw: 0.06 }); P(10, KEEP(0), "kp0", R0(-0.6, 0.16, -2.85), stand(ex<Expr>(t, [0, "smile"], [10.3, "nervous"], [TT.T_BIG, "laugh"]), { wave: q(t > 11.2 ? 0.85 : 0.5, 6), facing: 1, headTilt: ht(0, 5, 4) })); P(11, KEEP(1), "kp1", R0(0.62, 0.16, -2.85), stand(ex<Expr>(t, [0, "stern"], [TT.T_BIG, "shock"], [11.9, "laugh"]), { wave: t < 11 ? q(0.5 + 0.1 * Math.sin(t * 14), 6) : 0.85, facing: -1, headTilt: t < 11 ? q(9 * Math.sin(t * 8), 4) : ht(1) })); P(12, KEEP(2), "kp2", R0(0.02, 0.62, -3.35), stand(ex<Expr>(t, [0, "neutral"], [TT.T_BIG, "grin"]), { wave: 0.1, headTilt: ht(2, 4, 3) }), B0); break;
    }
    case 7: { // they put up a goat
      goat(G0, GY, { look: t < 13.6 ? O3(-6, 3, 14) : undefined }); for (const [k, x, z] of [[0, 1.6, 7.4], [1, 3.0, 6.9], [2, 4.2, 6.0]] as const) P(10 + k, KEEP(k), `kp${k}`, O3(x, 0, z), stand("laugh", { wave: wv(k), headTilt: ht(k) })); snowfall(16); break;
    }
    case 8: { // forty-three feet, three tons
      const u = t - TT.T_TONS, sq = u > 0 ? 1 - 0.07 * Math.exp(-u * 5) * Math.cos(u * 26) : 1; veh("goat", "", G0, 0, { sy: sq }); { const o: GO = {}; for (const sd of [1]) { const e = loc(G0, 0, o, 3.42, 9.98 * sq, sd * 0.46); veh("ball", "#fffdf4", e, 0, { s: 0.46 }); const d = u > 0 ? [0.1, -0.28] : [0.28, 0.05]; veh("ball", "#241726", [e[0] + d[0], e[1] + d[1], e[2] + 0.18], 0, { s: 0.2 }); veh("brow", "#8a5a1e", [e[0], e[1] + 0.58, e[2] + 0.2], 0, { s: 0.86, roll: u > 0 ? -0.25 : 0 }); } } const hT = 13.1 * glide01((t - TT.T_43 + 0.12) / 0.5); if (hT > 0.3) fx2(`tm`, 180, 1300, tapeM, O3(5.75, hT / 2, 0.5), 1.45, { h: hT, yaw: 0 } as Partial<FxPlace>); P(10, KEEP(0), "kp0", O3(5.5, 0, 4.2), stand(u > 0 ? "shock" : "grin", { wave: u > 0 ? 0.85 : 0.6, headTilt: ht(0) })); P(11, KEEP(1), "kp1", O3(-4.4, u > 0 ? 0.35 * Math.abs(Math.sin(u * 7)) * Math.exp(-u * 3) : 0, 3.8), stand(u > 0 ? "shock" : "smile", { wave: wv(1), headTilt: ht(1) })); if (u > 0) for (const x of [-1.9, 1.9]) puff(`tn${x}`, O3(x, 0.2, 1.6), TT.T_TONS, 1.8); break;
    }
    case 9: { // midnight
      for (const [k, x, y, t0] of [[0, -18.5, 27, 16.2], [1, -8.2, 29, 16.55], [2, -13, 33, 16.95], [3, -20, 23, 17.2], [4, -6.5, 23.5, 17.35]] as const) { const u = (t - t0) / 0.9; if (u < 0 || u > 1) continue; for (let j = 0; j < 14; j++) { const a = (j / 14) * 6.283, r = 3.4 * (1 - (1 - u) ** 3); card(out, `fw${k % 3}${q(1 - u, 6)}`, 40, 40, (p) => { p.g.globalAlpha = q(1 - u, 6); p.ell(20, 20, 15, 15, ["#ffd860", "#ff7a6a", "#8ad8ff"][k % 3], 0); p.g.globalAlpha = 1; }, O3(x + r * Math.cos(a), y + r * Math.sin(a) - 0.8 * u * u, -53), 0.62, 0.62, { soft: true }); } } snowfall(20); break;
    }
    case 10: { // up in flames
      const k = smooth((t - TT.T_UP + 0.05) / 0.9); goat(G0, GY, { c: t > TT.T_UP + 0.1 ? "char" : "straw", brow: -0.4, ps: 0.65, look: O3(-3, 0, 14) }); blaze(G0, GY, Math.max(k, 0)); boomAt(O3(0.6, 5.5, 3.2), TT.T_UP, 11, 1, true); for (const [j, x, z, d] of [[0, -2.2, 11.8, -1], [1, 5.6, 10.4, 1]] as const) P(10 + j, KEEP(j), `kp${j}`, O3(x + (t > TT.T_UP ? d * 1.2 * (t - TT.T_UP) : 0), 0, z), stand(t > TT.T_UP ? "shock" : "laugh", { wave: 0.85, headTilt: ht(j, 7, 12) })); break;
    }
    case 11: { // building it again, fast
      const st2 = t < 19.75 ? 0 : t < 20.15 ? 1 : 2; if (st2 === 0) { veh("bones", "", G0, GY); smoke("bn", O3(0, 5, 1), 4, 2, 2.2, 5, 1.5, 0, "120,110,124", 0.6); } else if (st2 === 1) { const s2 = 1 + 0.06 * Math.exp(-(t - 19.75) * 14); veh("goatB", "", G0, GY, { s: s2 }); } else goat(G0, GY, { s: 1 + 0.06 * Math.exp(-(t - 20.15) * 14), brow: 0 }); puff("b1", O3(0, 3.5, 5), 19.72, 4.4); puff("b2", O3(1.5, 8, 5), 20.12, 4.0); for (let k = 0; k < 4; k++) walker(40 + k, WORK(k), `wk${k}`, O3([-4.5, -1.6, 2.2, 4.6][k] + (k % 2 ? -1 : 1) * 2.0 * (t - 19.9), 0, 6.5 + 0.9 * k), k % 2 ? -1 : 1, 0, "stern", 3.2); veh("ladder", "", O3(3.6, 0, 4.2), 0.7, { pitch: -0.16 }); break;
    }
    case 12: { // people coming for it
      goat(G0, GY, { look: O3(9 * Math.cos(t * 7), 0, 9 * Math.sin(t * 7) + 3), brow: -0.35, ps: 0.8 }); const u = glide01((t - 20.6) / 2.0), r = lerp(9.2, 6.0, u); for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283 + 0.3, x = 0.4 + r * Math.cos(a), z = 1.6 + r * 0.92 * Math.sin(a); const at = O3(x, 0, z), v = { ...HOOD, jacket: ["#4a3f63", "#3a5468", "#63404a"][k % 3], pants: ["#342e48", "#2a3c4c", "#482e36"][k % 3], cap: ["#3a3250", "#2c4050", "#4c3038"][k % 3], buttons: ["#4a3f63", "#3a5468", "#63404a"][k % 3] }; P(1 + (k % 3) + 200, v, `hd${k % 3}`, at, { mode: "stroll", phase: run2(k, 1.6), expr: k % 2 ? "grin" : "smile", wave: 0.8 }, { scale: 1.7 }); const ph = PH(t + k * 0.2, 3, 6); fx2(`tc${ph}`, 160, 270, matchD(ph, true), near(at, 0.72, 2.55, 0.2), 0.7); glowAt(near(at, 0.72, 2.8, 0.1), 2.6); } snowfall(20); break;
    }
    case 13: { // the student's car
      const x = TT.CARX(t * FPS), b2 = 0.05 * Math.sin(t * 23); veh("car", "#d8503c", O3(x, 0.02 + Math.abs(b2) * 0.5, 7), 0.05 * Math.sin(t * 5), { roll: 0.02 * Math.sin(t * 19) }); const at = O3(x - 0.15, -0.52 + Math.abs(b2) * 0.5, 7.12); P(20, STUD, "stu", at, stand(ex<Expr>(t, [0, "stern"], [23.72, "grin"], [24.7, "laugh"]), { noArms: true, facing: 1, headTilt: ht(0, 5, 9) } as Partial<FrontOpts>), B0); for (let k = 0; k < 7; k++) { const u = (((t * 2.4 + k / 7) % 1) + 1) % 1; card(out, `cs${k % 5}${q(1 - u, 8)}`, 400, 300, smokeDraw((k % 5) + 1, q(0.85 * (1 - u), 8), "244,248,254"), O3(x - 1.6 - 3.2 * u, 0.25 + 0.7 * u, 7.0 + (k % 2 ? 0.9 : -0.9)), 0.7 + 1.9 * u, 0.5 + 1.4 * u, { soft: true }); } snowfall(24); break;
    }
    case 14: { // through the back legs
      const t0 = TT.T_THRU + 0.12, u = t - t0, v = 15, x = -1.9 + v * u, hit = u > 0; const ph2 = hit ? 0.6 * (u < 0.28 ? smooth(u / 0.28) : 1 + 0.12 * Math.exp(-(u - 0.28) * 6) * Math.sin((u - 0.28) * 22)) : 0; if (!hit) goat(G0, 0, { look: O3(-9, 1, 4), brow: -0.3 }); else { const c = Math.cos(ph2), s2 = Math.sin(ph2); goat(O3(1.9 - 1.9 * c, -1.9 * s2 - 0.95 * smooth(u / 0.28), 0), 0, { k: "goatF", roll: ph2, brow: -0.45, ps: 0.65, look: O3(12, 9, 10) }); }
      if (x < 17) veh("car", "#d8503c", O3(x, 0.02, 0.2), 0.04 * Math.sin(t * 20)); if (hit) for (let k = 0; k < 2; k++) { const y = 2.6 + (7 + 2 * k) * u - 10 * u * u; if (y > 0.4 || u < 0.4) veh("leg", "", O3(-1.9 + (k ? -5 : 3.5) * u, Math.max(0.5, y), 1.6 + 2.2 * u + k), 0.4 + k, { roll: 6 * u * (k ? 1 : -1) }); else veh("leg", "", O3(-1.9 + (k ? -5 : 3.5) * Math.min(u, 0.95), 0.5, 1.6 + 2.2 * Math.min(u, 0.95) + k), 0.2 + k, { roll: 1.57 }); }
      if (hit) { puff("cr", O3(-1.9, 1.2, 2.4), t0, 3.6); puff("st", O3(-3, 0.6, 2.4), t0 + 0.24, 3.6); for (let k = 0; k < 26; k++) { const a = hh(k, 1) * 3.14, r = 4 + 5 * hh(k, 2), y = 2 + r * Math.sin(a) * u - 6 * u * u; if (y > 0) fx2("stw", 60, 20, (p) => p.stroke([[6, 10], [54, 10]], 8, "#f0c050"), O3(-1.9 + r * Math.cos(a) * u, y, 2.6), 0.5, { rot: 7 * u + k }); } }
      P(41, GUARD, "grd", O3(4.6, 0, 7.5), stand(hit ? "shock" : "neutral", { wave: hit ? 0.88 : 0.1, facing: -1, headTilt: ht(0, hit ? 7 : 2, 9) })); break;
    }
    case 15: { // the tourist
      const at = O3(0.4, 0, 12.1); goat(G0, GY, { look: O3(0.4, 1.6, 12), brow: 0.4 }); P(21, TOUR, "tour", at, stand(ex<Expr>(t, [0, "smile"], [28.5, "grin"]), { wave: 0.8, headTilt: ht(0, 5, 4) })); held("cm", 200, 160, camera35, at, 0, 0.92, 0.12, 0.3); const ph = PH(t, 3, 6); if (t > 28.0) { tool(`lg${ph}`, 140, 230, lighter(ph), at, 0.17, 0.05, 70, 180); glowAt(near(at, 0.42, 1.5, 0.05), 0.9); } else tool("ph", 120, 220, phoneF, at, 0.17, 0.1, 60, 160); snowfall(30); break;
    }
    case 16: { // he set it on fire
      const k = smooth((t - TT.T_ONFIRE + 0.3) / 0.8), at = O3(-0.1, 0, 12.6); goat(G0, GY, { c: k > 0.25 ? "char" : "straw", brow: -0.42, ps: 0.65, look: O3(-1, 2, 13) }); blaze(G0, GY, k); P(21, TOUR, "tour", at, stand(ex<Expr>(t, [0, "smile"], [29.5, "laugh"]), { wave: wv(0, 6), headTilt: ht(0, 5, 5) })); held("cm", 200, 160, camera35, at, 0, 0.92, 0.12, 0.3); break;
    }
    case 17: { // perfectly legal
      P(21, TOUR, "tour", R1(-0.42, 0, -2.75), stand(ex<Expr>(t, [0, "nervous"], [30.9, "smile"], [TT.T_LEGAL, "grin"]), { wave: q(t > 31 ? 0.5 + 0.12 * Math.sin(t * 7) : 0.3, 6), facing: 1, headTilt: ht(0, 5, 4) })); P(22, COP, "cop", R1(0.42, 0, -2.85), stand(ex<Expr>(t, [0, "stern"], [32.2, "tired"]), { wave: 0.14, facing: -1, headTilt: t > 32.2 ? 8 : ht(1, 2, 2) })); break;
    }
    case 18: { // eighteen days
      const n = Math.max(0, Math.min(18, Math.floor((t - 33.25) / 0.075) + 1)); if (n > 0) fx2(`ty${n}`, 420, 540, tally(n), R2(-0.7, 2.05, -3.86), 1.15, { yaw: 0 }); P(21, JAILD, "jail", R2(0.22, 0, -2.0), stand(ex<Expr>(t, [0, "shock"], [33.6, "sad"], [TT.T_JAIL, "teary"]), { wave: 0.55, headTilt: ht(0, 6, 3) })); veh("bars", "", R2(0, 0, -1.35)); motes(12, R2(0, 0, 0)[0], 1.9, R2(0, 0, -2.6)[2], 2.6, "rgba(190,206,240,.7)"); break;
    }
    case 19: { // the flaming arrow
      const u = clamp01((t - TT.ARROW0) / (TT.T_ARROW - TT.ARROW0)), p0 = TT.ARROW(u), hit = t >= TT.T_ARROW, ph = PH(t, 3, 6), k = smooth((t - TT.T_ARROW) / 1.0); goat(G0, GY, { c: k > 0.4 ? "char" : "straw", brow: -0.42, ps: 0.7, look: hit ? O3(-1, 6, 4) : O3(p0[0], p0[1], p0[2]) }); if (!hit) { const p1 = TT.ARROW(u + 0.02), a = Math.atan2(p1[1] - p0[1], Math.hypot(p1[0] - p0[0], p1[2] - p0[2])); fx2(`ar${ph}`, 580, 300, arrowD(ph), O3(...p0), 2.5, { rot: a }); glowAt(O3(p0[0] + 0.8, p0[1], p0[2] - 0.3), 2.6); for (let j = 1; j < 7; j++) { const b2 = TT.ARROW(Math.max(0, u - j * 0.017)); card(out, `at${j}`, 400, 300, smokeDraw((j % 5) + 1, q(0.6 * (1 - j / 7), 8), "90,72,92"), O3(b2[0] - 0.8, b2[1] + 0.05 * j, b2[2] - 0.2), 0.5 + 0.18 * j, 0.4 + 0.14 * j, { soft: true }); } } blaze(G0, GY, k); snowfall(24); break;
    }
    case 20: case 21: { // the line-up: two shapes in the dark, then the lights
      const sa = id === 21 && t >= TT.T_SANTA - 0.05, gi = id === 21 && t >= TT.T_GING - 0.05, K = "#1d1a2c"; P(23, sa ? SANTA : { jacket: K, pants: K, boots: K, hat: "beanie", cap: K, buttons: K, skin: K, build: "stout" }, sa ? "santa" : "sil", R3(-0.52, 0, -3.0), stand(sa ? ex<Expr>(t, [0, "shock"], [40.6, "nervous"]) : "neutral", { wave: sa ? 0.7 : 0.1, headTilt: ht(0, 5, 5) }));
      const w = 1.08, ar = q(gi ? 0.5 + 0.5 * Math.sin(t * 8) : 0, 4), v = gi && t < 41.6 ? 1 : 0; fx2(`gm${gi}${v}${ar}`, 400, 620, gi ? ginger(v, ar) : gingerSil, R3(0.55, w * 0.775 - 0.05 + (gi ? 0.04 * Math.abs(Math.sin(t * 9)) : 0), -3.0), w, { rot: 0.03 * Math.sin(t * 4) }); blob(out, ...R3(0.55, 0, -3.0), 1); if (!sa) { fx2("qm", 220, 220, mark("?"), R3(0.02, 2.15 + 0.03 * Math.sin(t * 6), -3.3), 0.5, { rot: 0.1 * Math.sin(t * 5) }); } break;
    }
    case 22: { // fences, guards, cameras
      const pp = (t0: number) => Math.max(0.001, pop(t, t0)); goat(G0, GY, { look: t < 43.2 ? O3(-8, 4, 14) : t < 43.85 ? O3(6, 0, 9) : t < 44.2 ? O3(-5, 0, 9) : undefined, brow: 0.2, bl: 0.1 }); if (t > TT.T_FENCE - 0.1) for (let k = 0; k < 5; k++) veh("fence", "", O3(-6 + 3 * k, 0, 7.6), 0, { sy: pp(TT.T_FENCE - 0.08 + 0.05 * k) }); if (t > TT.T_FENCE - 0.1) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) veh("fence", "", O3(sd * 7.5, 0, 6.1 - 3 * k), Math.PI / 2, { sy: pp(TT.T_FENCE + 0.05 * k) }); if (t > TT.T_GUARD - 0.1) for (const [k, x] of [[0, -2.5], [1, -0.5], [2, 1.6], [3, 3.5]] as const) { const s2 = pp(TT.T_GUARD - 0.06 + 0.04 * k); P(41 + k, GUARD, "grd", O3(x, 1.2 * (Math.min(1, s2) - 1), 10.2), stand(k % 2 ? "stern" : "proud", { prop: "salute", headTilt: ht(k, 3, 3) }), { scale: 1.25 }); } if (t > TT.T_CAMS - 0.1) for (const [k, x, z] of [[0, -3.0, 8.5], [1, 4.3, 8.5]] as const) veh("campole", "", O3(x, 0, z), 0.6 * Math.sin(t * 2.4 + k) - 1.2, { s: 1.35, sy: pp(TT.T_CAMS - 0.06 + 0.05 * k) }); snowfall(16); break;
    }
    case 23: { // the hackers
      const ph = Math.floor(t * 12) % 4; for (const [k, x, y] of [[0, -0.64, 0.9], [1, 0.64, 0.9]] as const) { veh("mon", "", R4(x, y, -2.6), k ? -0.25 : 0.25); wall(`sc${k ? 1 : 0}${k ? ph : 0}`, 400, 300, screen(k ? 1 : 0, ph), R4(x + (k ? -0.062 : 0.062), y + 0.44, -2.355), 0.72, { yaw: k ? -0.25 : 0.25 }); } P(24, HACK(0), "hk0", R4(-0.34, 0.2, -3.45), stand(ex<Expr>(t, [0, "stern"], [47.05, "grin"]), { wave: q(0.35 + 0.08 * Math.sin(t * 24), 6), headTilt: ht(0, 4, 7) })); P(25, HACK(1), "hk1", R4(0.38, 0.2, -3.5), stand(ex<Expr>(t, [0, "smile"], [47.0, "laugh"]), { wave: t > 47.0 ? wv(1, 10) : 0.5, facing: -1, headTilt: ht(1, 5, 5) })); card(out, "glc", 400, 400, (p) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(130,230,255,0.42)"); gr.addColorStop(1, "rgba(90,150,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); }, R4(0, 1.75, -3.8), 4.2, 3.4, { soft: true }); break;
    }
    case 24: { // the cameras go dark
      const ph = Math.floor(t * 15) % 5; for (const [k, x, y] of [[0, -1.72, 0.9], [1, -0.8, 0.9], [2, -1.72, 1.69], [3, -0.8, 1.69]] as const) { const off = t > TT.T_KNOCK + 0.16 * k; veh("mon", "", R5(x, y, -3.1), 0); wall(`sc${off ? 1 : 0}${off ? (ph + k) % 5 : 0}`, 400, 300, screen(off ? 1 : 0, (ph + k) % 5), R5(x, y + 0.44, -2.86), 0.76); } break;
    }
    case 25: { // guess what burned
      const on = t > TT.T_GUESS + 0.1; wall(`wv${on ? PH(t, 2.2, 8) : "n"}`, 640, 580, winView(on ? PH(t, 2.2, 8) : -1), R5(1.4, 2.0, -3.78), 2.06); if (on) { glowAt(R5(1.4, 1.9, -3.4), 3.6 + 0.2 * Math.sin(t * 15)); } for (const [k, x] of [[1, -0.8]] as const) { const ph = Math.floor(t * 15) % 5; veh("mon", "", R5(x, 0.9, -3.1), 0); wall(`sc1${ph}`, 400, 300, screen(1, ph), R5(x, 0.9 + 0.44 * k, -2.86), 0.76); } P(41, GUARD, "grd", R5(0.45, 0, -2.75), stand(ex<Expr>(t, [0, "neutral"], [49.35, "shock"]), { prop: t < 49.3 ? "cup" : null, wave: t < 49.3 ? undefined : 0.85, headTilt: ht(0, t > 49.3 ? 7 : 3, t > 49.3 ? 12 : 3), facing: 1 })); break;
    }
    case 26: { // the bribe
      const g1 = O3(-0.5, 0, 9.6), s1 = O3(0.5, 0, 9.7); goat(G0, GY, { look: O3(0, 1.5, 9.6), brow: 0.3 }); for (let k = 0; k < 4; k++) veh("fence", "", O3(-4.5 + 3 * k, 0, 7.6), 0); P(41, GUARD, "grd", g1, stand(ex<Expr>(t, [0, "neutral"], [TT.T_BRIBE, "shock"]), { wave: t > 52.1 ? 0.75 : 0.12, facing: 1, headTilt: ht(0, 4, 4) })); P(26, SHADY, "shd", s1, stand(ex<Expr>(t, [0, "smile"], [52, "grin"]), { wave: 0.4, facing: -1, headTilt: ht(1, 5, 4) })); const op = pop(t, 51.75); if (op > 0.05) { fx2("cse", 400, 310, caseD, O3(0.05, 0.86, 10.1), 0.66 * op); glowAt(O3(0.05, 0.95, 10.0), 1.3 * op); } snowfall(30); break;
    }
    case 27: { // the goat hears the plan
      const k = t > TT.T_KID - 0.05; goat(G0, GY, { look: k ? undefined : O3(2.8, 1, 8.8), brow: k ? -0.42 : 0.25, ps: k ? 0.6 : 1 }); for (let j = 0; j < 4; j++) veh("fence", "", O3(-4.5 + 3 * j, 0, 7.6), 0); snowfall(26); break;
    }
    case 28: { // by helicopter
      const x = 1.0 + 0.5 * Math.sin(t * 1.7) + 9 * (1 - glide01((t - 54.75) / 0.75)), y = 17.0 + 0.3 * Math.sin(t * 2.6); goat(G0, GY, { look: O3(x, 16, 2), brow: -0.45, ps: 0.6 }); veh("heli", "", O3(x, y, 1.4), 0.25 + Math.PI, { s: 1.15, roll: -0.08 }); const ph = Math.floor(t * 20) % 3; fx2(`rt${ph}`, 800, 90, (p) => { p.g.fillStyle = "rgba(225,232,246,0.4)"; p.g.beginPath(); p.g.ellipse(400, 45, 380, 24 + ph * 4, 0, 0, 7); p.g.fill(); p.stroke([[30 + ph * 60, 40 + ph * 5], [770 - ph * 60, 50 - ph * 5]], 11, "#2c3444"); }, O3(x, y + 4.35, 1.4), 9.5, { soft: true }); const ra = 0.1 * Math.sin(t * 3); veh("rope", "", O3(x, y - 4.6, 1.4), 0, { sy: 5.2 }); fx2("hook", 140, 160, (p) => { p.stroke([[70, 6], [70, 70]], 24, INKC); p.arc(70, 100, 34, 34, -90, 180, 28, INKC); p.arc(70, 100, 34, 34, -90, 180, 14, "#c8d0d8"); p.stroke([[70, 6], [70, 68]], 12, "#c8d0d8"); }, O3(x, y - 5.1, 1.5), 1.1, { rot: ra }); P(41, GUARD, "grd", O3(-1.5, 0, 13.5), stand("shock", { wave: 0.88, headTilt: ht(0, 6, 10) })); for (let k = 0; k < 14; k++) { const u = (((t * 1.6 + k / 14) % 1) + 1) % 1, a = k * 2.4; card(out, `hw${k % 5}${q(1 - u, 6)}`, 400, 300, smokeDraw((k % 5) + 1, q(0.5 * (1 - u), 6), "236,242,252"), O3(x * 0.5 + Math.cos(a) * (3 + 6 * u), 0.4 + 0.8 * u, 4 + Math.sin(a) * (2 + 4 * u)), 2 + 2 * u, 1.5 + 1.5 * u, { soft: true }); } snowfall(36); break;
    }
    case 29: { // the birthday
      const J = (k: number) => (t > 58.6 ? 0.25 * Math.abs(Math.sin(t * 7 + k)) : 0); goat(O3(0, 0.12 * Math.abs(Math.sin(t * 5)), 0), GY, { hat: true, brow: -0.05, look: t < 57.6 ? O3(0, 1, 10) : undefined }); veh("table", "", O3(0.4, 0, 9.6)); veh("cake", "", O3(0.4, 0.9, 9.6), 0, { s: 1.1 }); { const k = pop(t, TT.T_FIFTY - 0.1); if (k > 0.05) fx2("n50", 440, 360, num50, O3(1.7, 5.2, 6.4), 2.5 * k, { rot: 0.05 * Math.sin(t * 5) }); } fx2("bnt", 1000, 160, bunting, O3(-1.2, 6.2 + 0.06 * Math.sin(t * 3), 7), 9.5); for (const [k, x, z] of [[0, -3.0, 9.6], [1, -1.7, 10.0], [2, 2.6, 10.1], [3, 3.9, 9.7], [5, -0.7, 10.6], [6, 1.6, 10.9]] as const) TN(k, O3(x, J(k), z), stand(t > 58.6 ? "laugh" : k % 2 ? "grin" : "smile", { wave: wv(k, 9), headTilt: ht(k) })); if (t > TT.T_FIFTY - 0.05) for (let k = 0; k < 44; k++) { const u = t - TT.T_FIFTY, y = 13 - (((hh(k, 2) * 14 + u * (3 + 2 * hh(k, 3))) % 14) + 14) % 14; fx2(`cf${k % 4}`, 40, 40, conf(k), O3(-6 + 13 * hh(k, 4) + 0.3 * Math.sin(t * 3 + k), y, 5 + 8 * hh(k, 5)), 0.2, { rot: 4 * t + k }); } break;
    }
    case 30: { // ashes
      veh("bones", "", G0, GY); veh("hat", "", loc(G0, GY, {}, 2.45, 10.0, 0), GY, { roll: 0.5 }); smoke("as", O3(0.3, 5.5, 1.5), 7, 2.6, 3.4, 7, 2, 0, "120,110,126", 0.7); smoke("a2", O3(-1.5, 0.6, 2), 4, 2.2, 2.2, 4, 1, 0, "120,110,126", 0.6); for (const [x, z, w, sd] of [[-1.6, 2.4, 1.1, 0], [1.7, 1.4, 0.9, 1], [0.2, 3.0, 0.8, 2]] as const) flame(O3(x, 0, z), w, sd); embers(16, O3(0, 1, 2), 7, 8); fx2("ashp", 600, 140, (p) => { p.ell(300, 100, 280, 60, "#4a4454", 0); p.ell(230, 84, 150, 46, "#5e586a", 0); p.ell(400, 92, 120, 36, "#3a3444", 0); }, O3(0, 0.35, 2.8), 6); const g1 = O3(-1.55, 0, 12.4); P(41, GUARD, "grd", g1, stand(ex<Expr>(t, [0, "shock"], [60.4, "sad"]), { wave: 0.35, headTilt: ht(0, 4, 2.4) })); fx2("cks", 200, 190, (p) => { p.poly([[20, 60], [150, 30], [182, 60], [182, 150], [20, 150]], "#f6e0c0", 10); p.poly([[20, 60], [150, 30], [182, 60]], "#f2a0a8", 9); p.stroke([[24, 106], [180, 106]], 12, "#e87a8a"); p.stroke([[110, 40], [110, 8]], 10, "#4a9ad0"); }, near(g1, 0.3, 0.98, 0.2), 0.32); snowfall(24); break;
    }
    case 31: { // a quiet 2023
      goat(G0, GY, { look: O3(0.4 + 3 * Math.sin(t * 1.4), 1, 11), brow: 0 }); for (let k = 0; k < 5; k++) veh("fence", "", O3(-6 + 3 * k, 0, 7.6), 0); const g1 = O3(-0.05, 0, 12.6), n = t < TT.T_NOF ? 0 : t < TT.T_NOA ? 1 : 2; P(41, GUARD, "grd", g1, stand(ex<Expr>(t, [0, "relief"], [63.1, "smile"], [63.55, "grin"]), { wave: 0.35, headTilt: ht(0, 5, 2.5) })); held(`cb${n}`, 300, 400, clipb(n), g1, -0.22, 0.93, 0.2, 0.4, { rot: -0.08 }); for (const [k, x, d] of [[2, -4.0, 1], [3, 5.6, -1]] as const) walker(60 + k, TOWN(k), `tn${k}`, O3(x + d * 0.9 * (t - 61.5), 0, 9.2), d, 0, "smile", 1.4); flyers(O3(-3, 0, 0)[0], 16, -8, 3, 6, "#3a3440", 1.2); snowfall(14); break;
    }
    case 32: case 33: { // safe... and a bird
      const b2 = id === 33, land = glide01((t - 66.3) / 0.42), nose = loc(G0, GY, {}, 4.66, 9.08, 0); goat(G0, GY, b2 ? { look: [nose[0], nose[1] + 0.1, nose[2]], brow: -0.35 } : { shut: t > 64.75 && t < 65.35 ? 2 : 0, brow: -0.06, bl: 0.14 });
      if (b2) { const on = land >= 1; daws([nose[0] + 5 * (1 - land), nose[1] + 0.33 + 3.2 * (1 - land), nose[2] + 1.0 * (1 - land) + 0.1], 1.05, on ? (Math.floor(t * 6) % 3 === 0 && t > 67.0 ? 10 : 9) : flap(0), 0.15, true); } else { for (let k = 0; k < 3; k++) { const a = t * 0.6 + k * 2; daws(O3(-7 + 3 * k + 1.4 * (t - 64), 13.4 + 0.6 * Math.sin(a) + k * 0.7, -9), 1.0, flap(k, 2.4), 0); } } snowfall(14); break;
    }
    case 34: { // the flock
      goat(G0, GY, { look: O3(9 * Math.sin(t * 8), 8, 12), brow: -0.45, ps: 0.65 }); const pts: [number, number, number][] = [[-2.4, 8.0, 0.3], [-1.4, 8.05, 0.2], [-0.4, 8.05, 0.4], [0.6, 8.05, 0.2], [1.3, 13.0, 0.8], [0.3, 13.3, 0.95], [-2.0, 6.4, 1.75], [-0.6, 6.0, 1.8], [0.9, 6.5, 1.75], [2.7, 7.6, 1.2], [4.3, 9.3, 0.1], [-3.5, 8.3, 0]]; pts.forEach(([x, y, z], k) => { const l = glide01((t - 67.45 - 0.05 * k) / 0.4), p = loc(G0, GY, {}, x, y, z), a = hh(k, 4) * 6.28; if (l > 0.02) daws([p[0] + 9 * (1 - l) * Math.cos(a), p[1] + 0.35 + 5 * (1 - l), p[2] + 0.3 + 3 * (1 - l)], 1.25, l < 1 ? flap(k) : (Math.floor(t * 9 + k) % 2 ? 10 : 9), 0.3, k % 2 === 0); }); for (let k = 0; k < 16; k++) { const a = t * (1.5 + hh(k, 2)) * (k % 2 ? 1 : -1) + k * 1.1, r = 5 + 3 * hh(k, 3); daws(O3(1 + r * Math.cos(a), 4 + 9 * hh(k, 5) + Math.sin(t * 3 + k), 3 + r * 0.6 * Math.sin(a)), 1.15, flap(k), 0.1, Math.sin(a) * (k % 2 ? 1 : -1) > 0); } for (let k = 0; k < 18; k++) { const u = (((t * 0.9 + hh(k, 6)) % 1) + 1) % 1; fx2("stw", 60, 20, (p) => p.stroke([[6, 10], [54, 10]], 8, "#f0c050"), O3(-3 + 7 * hh(k, 7), 8 * (1 - u * u) + 0.2, 4.4), 0.42, { rot: 5 * u + k }); } break;
    }
    case 35: { // eaten
      goat(G0, GY, { c: "peck", brow: -0.4, bl: 0.05, look: O3(1, 0.4, 9) }); for (const [k, x, z, f] of [[0, -1.9, 9.4, 1], [1, -0.2, 9.9, 1], [2, 1.7, 9.6, 1], [3, 3.4, 8.8, 0.8], [4, 0.7, 11.0, 1]] as const) { const h2 = 0.05 * Math.abs(Math.sin(t * 6 + k)); daws(O3(x, 0.62 + h2, z), 1.5, Math.floor(t * 4 + k) % 4 === 0 ? 10 : 9, f, k % 2 === 1, 0.06 * Math.sin(t * 5 + k)); blob(out, ...O3(x, 0, z), 1.1); } { const p = loc(G0, GY, {}, 0.3, 13.4, 0.95); daws([p[0], p[1] + 0.35, p[2] + 0.2], 1.4, 9, 1, true); } for (let k = 0; k < 10; k++) { const u = (((t * 0.6 + hh(k, 6)) % 1) + 1) % 1; fx2("stw", 60, 20, (p) => p.stroke([[6, 10], [54, 10]], 8, "#f0c050"), O3(-3 + 7 * hh(k, 7), 7 * (1 - u * u) + 0.2, 4.4), 0.42, { rot: 5 * u + k }); } snowfall(12); break;
    }
    case 36: { // sixty years in a row
      for (let k = 0; k < 9; k++) { const at = O3(-44 + 11.5 * k, 0, 0); if (k % 2) { veh("bones", "", at, GY); smoke(`r${k}`, [at[0], 5, at[2] + 1], 4, 2.4, 3, 7, 2.5, 0, "120,104,118", 0.65); flame([at[0] - 1.4, 0, at[2] + 2.4], 1.7, k); flame([at[0] + 1.5, 0, at[2] + 1.8], 1.3, k + 3); } else goat(at, GY, { brow: k === 4 ? -0.3 : 0.05, look: k === 4 ? O3(-44 + 11.5 * 5, 4, 0) : undefined }); } snowfall(26); break;
    }
    case 37: { // building it again
      const done = t > TT.T_BUILDS + 0.05, y = 4.5 * (1 - glide01((t - 72.9) / 1.2)); veh("goatB", "", G0, GY); goat(O3(0, y, 0), GY, { k: "goatH", brow: done ? -0.05 : 0.1, look: done ? undefined : O3(5, 0, 9) }); veh("crane", "", O3(-6.2, 0, -2.6), -0.46); veh("rope", "", O3(1.12, 12.6 + y, 1.02), 0, { sy: Math.max(0.1, 4.8 - y) }); if (done) puff("hd", O3(1.6, 7.4, 3.6), TT.T_BUILDS + 0.02, 2.6); for (const [k, x, z] of [[0, 3.4, 10.0], [1, -2.2, 9.6], [2, 0.8, 9.0]] as const) P(40 + k, WORK(k), `wk${k}`, O3(x, done ? 0.2 * Math.abs(Math.sin(t * 7 + k)) : 0, z), stand(done ? "laugh" : "stern", { wave: wv(k), headTilt: ht(k) })); for (const [k, x, z] of [[0, 5.0, 11.2], [3, -3.7, 10.8], [5, 2.0, 11.6]] as const) TN(k, O3(x, done ? 0.2 * Math.abs(Math.sin(t * 7 + k)) : 0, z), stand(done ? "laugh" : "smile", { wave: wv(k + 3), headTilt: ht(k) })); snowfall(26); break;
    }
  }
  return out;
};
