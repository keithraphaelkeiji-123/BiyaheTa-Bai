// The Aircraft Carrier Made of Ice: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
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
const RED = "#c8303a", MOU = "#4a3428";
const PYKE: Outfit = { jacket: "#a8865c", pants: "#5a5048", boots: "#4a3226", hat: "hair", hair: "#4a3226", beard: "#4a3226", moustache: "#4a3226", buttons: "#5a4030", belt: "#e8dcc0", skin: SK[0] };
const CHUR: Outfit = { jacket: "#2f3140", pants: "#3a3c4a", boots: "#1c1a22", hat: "fedora", cap: "#2a2a34", buttons: "#d8c8a0", belt: "#f4f0e4", skin: "#f8d4bc", build: "stout" };
const MOUNT: Outfit = { jacket: "#26396c", pants: "#26396c", boots: "#1c1a22", hat: "copcap", cap: "#f4f0e6", hair: "#3a2a22", buttons: "#f0c850", epaulets: "#f0c850", skin: SK[0] };
const BROOK: Outfit = { jacket: "#a89460", pants: "#94804e", boots: "#4a3020", hat: "copcap", cap: "#a08a54", hair: "#4a3428", moustache: MOU, buttons: "#f0c850", belt: "#6a4428", skin: SK[1] };
const GEN = (v: number): Outfit => ({ jacket: ["#a89460", "#26396c", "#6a86a8", "#8a7a4c", "#2f4478", "#9a8c64"][v % 6], pants: ["#94804e", "#26396c", "#5a7698", "#c8b484", "#2f4478", "#7a6c4a"][v % 6], boots: "#2a2024", hat: "copcap", cap: ["#a08a54", "#f4f0e6", "#6a86a8", "#8a7a4c", "#f4f0e6", "#9a8c64"][v % 6], hair: ["#8a8488", "#5a3422", "#c8763a", "#d8d2c8", "#2f2428", "#8a5a34"][v % 6], moustache: [undefined, "#8a8488", "#c8763a", undefined, "#2f2428", undefined][v % 6], buttons: "#f0c850", epaulets: v % 2 ? "#f0c850" : undefined, build: v % 3 === 1 ? "stout" : undefined, skin: SK[[0, 1, 3, 0, 1, 3][v % 6]] });
const SCI = (v: number): Outfit => ({ jacket: "#f4f6f2", dress: "#f4f6f2", pants: "#5a6478", boots: "#2a2a34", hat: "beanie", cap: ["#c8443a", "#3f7a8a", "#d8a03c"][v % 3], hair: ["#5a3422", "#2f2428", "#c8763a"][v % 3], buttons: "#8a94a4", moustache: v % 3 === 1 ? "#2f2428" : undefined, skin: SK[[0, 1, 3][v % 3]] });
const BUTCH: Outfit = { jacket: "#f4ece0", pants: "#3a4a6a", boots: "#2a2024", hat: "boater", cap: "#a8302e", hair: "#8a5a34", moustache: "#8a5a34", belt: "#c8443a", buttons: "#b8a890", build: "stout", skin: "#f4c8a8" };
const CO = (v: number): Outfit => ({ jacket: ["#c0503e", "#4a7a6a", "#c8943c", "#5a6fa0", "#8a5a7a"][v % 5], pants: ["#4a5468", "#5a4a40", "#3f4a48"][v % 3], boots: "#3a2a24", hat: v % 2 ? "cap" : "beanie", cap: ["#e0b048", "#6a5a4a", "#4a6a94", "#8a4a3c", "#d8d0bc"][v % 5], hair: ["#5a3422", "#c8763a", "#2f2428"][v % 3], beard: v % 3 === 1 ? "#a8602c" : undefined, moustache: v % 3 === 1 ? "#a8602c" : undefined, belt: "#4a3024", skin: SK[v % 4] });
const FOREM: Outfit = { jacket: "#4a5a48", pants: "#3a3a40", boots: "#2a2024", hat: "fedora", cap: "#6a5a44", hair: "#2f2428", moustache: "#2f2428", buttons: "#d8c8a0", belt: "#e8dcc0", skin: SK[1], build: "stout" };
const CAPT: Outfit = { jacket: "#26396c", pants: "#26396c", boots: "#1c1a22", hat: "copcap", cap: "#f8f4ea", beard: "#e8e2d8", moustache: "#e8e2d8", buttons: "#f0c850", epaulets: "#f0c850", skin: SK[0], build: "stout" };
const SAIL = (v: number): Outfit => ({ jacket: ["#3a5a94", "#f0ece0", "#4a6aa4"][v % 3], pants: ["#2f4468", "#e4dcc8", "#2f4468"][v % 3], boots: "#1c1a22", hat: "beanie", cap: ["#2a3a5c", "#f4f0e4"][v % 2], hair: ["#5a3422", "#c8763a", "#2f2428"][v % 3], skin: SK[v % 4] });
const UBO = (v: number): Outfit => ({ jacket: ["#4a525c", "#5a5a52"][v % 2], pants: "#3a3e48", boots: "#1c1a22", hat: v === 0 ? "copcap" : "beanie", cap: v === 0 ? "#d8d4c8" : "#2a303c", hair: "#8a6a44", beard: v === 1 ? "#8a6a44" : undefined, buttons: "#a8a898", skin: SK[0] });
const CLERK: Outfit = { jacket: "#5a6a7a", pants: "#4a4450", boots: "#2a2024", hat: "hair", hair: "#c8763a", moustache: "#c8763a", buttons: "#d8c8a0", belt: "#f4ead0", skin: SK[0] };

// ---------------- props ----------------
const flakeD = (p: Pen) => p.ell(24, 24, 17, 17, "#ffffff", 0);
const smack = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10, r = i % 2 ? 108 : 186; P.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(P, "#ffd84a", 13); const Q: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10 + 0.1, r = i % 2 ? 60 : 112; Q.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(Q, "#fff6d0", 0); };
const ri = (v: number) => ((Math.round(v) % 6) + 6) % 6;
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC, font = "serif") => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; g.fillText(s, x, y); };
const toyPlane = (p: Pen) => { p.poly([[30, 92], [60, 64], [190, 60], [250, 78], [262, 96], [190, 112], [60, 110]], RED, 10); p.poly([[34, 90], [18, 40], [48, 40], [74, 70]], "#f0c040", 9); p.poly([[104, 96], [176, 92], [150, 140], [92, 140]], "#f0c040", 9); p.ell(172, 62, 26, 17, "#a8dcf0", 8); p.stroke([[268, 52], [268, 140]], 11, INKC); p.ell(262, 96, 11, 13, "#f8e8b0", 6); p.ell(100, 148, 13, 13, "#4a4454", 6); p.ell(170, 148, 13, 13, "#4a4454", 6); };
const board = (p: Pen) => { p.poly([[16, 40], [560, 40], [590, 58], [540, 116], [40, 116]], "#c8925a", 11); p.poly([[16, 40], [560, 40], [566, 54], [22, 54]], "#e8c088", 6); for (let i = 0; i < 8; i++) p.stroke([[60 + i * 62, 47], [92 + i * 62, 47]], 6, "#fbf4e2"); p.poly([[380, 42], [380, 8], [440, 8], [440, 42]], "#a8743f", 9); };
const sackD = (p: Pen) => { p.poly([[70, 30], [170, 22], [196, 70], [214, 220], [180, 286], [60, 290], [26, 226], [48, 70]], "#c8a468", 12); p.stroke([[60, 70], [186, 62]], 9, "#7a5a34"); word1(p, "WOOD", 120, 150, 46, "#5a3a24", "sans-serif"); word1(p, "PULP", 120, 200, 46, "#5a3a24", "sans-serif"); };
const paddleD = (p: Pen) => { p.stroke([[60, 10], [60, 300]], 30, INKC); p.stroke([[60, 12], [60, 300]], 17, "#c8924c"); p.poly([[24, 280], [96, 280], [100, 392], [20, 392]], "#b07c44", 11); };
const pistolD = (p: Pen) => { p.poly([[70, 150], [116, 80], [150, 86], [136, 166], [92, 172]], "#7a4a2c", 11); p.poly([[92, 48], [280, 48], [280, 82], [168, 92], [120, 100], [88, 84]], "#4a5262", 11); p.ell(148, 70, 28, 25, "#6a7486", 9); p.stroke([[262, 46], [262, 34]], 11, INKC); p.arc(158, 104, 20, 18, 0, 180, 8); };
const flashD = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 18; i++) { const a = (i * Math.PI) / 9, r = i % 2 ? 70 : i % 4 ? 130 : 188; P.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.8]); } p.poly(P, "#ffc83a", 10); p.ell(200, 200, 52, 44, "#fff8d8", 0); };
const bulletD = (p: Pen) => { p.poly([[20, 24], [90, 24], [128, 45], [90, 66], [20, 66]], "#e0a848", 9); p.poly([[20, 24], [44, 24], [44, 66], [20, 66]], "#b87c30", 6); };
const beeD = (f: number) => (p: Pen) => { const w = f ? 34 : 14; p.ell(86, 44 - w * 0.3, 20, w, "#e8f6ff", 6); p.ell(116, 44 - w * 0.3, 20, w, "#e8f6ff", 6); p.poly([[34, 62], [140, 62], [184, 90], [140, 118], [34, 118]], "#f0b840", 10); for (const x of [62, 98]) p.stroke([[x, 66], [x, 114]], 13, INKC); p.ell(144, 84, 10, 11, "#fff", 5); p.ell(147, 86, 4, 5, INKC, 0); p.stroke([[130, 66], [154, 74]], 7, INKC); p.arc(148, 106, 9, 6, 200, 340, 5); };
const shardD = (k: number) => (p: Pen) => p.poly(k % 3 === 0 ? [[14, 60], [50, 8], [92, 40], [60, 92]] : k % 3 === 1 ? [[10, 30], [80, 12], [94, 70], [36, 88]] : [[24, 10], [74, 24], [88, 84], [18, 66]], ["#c8ecfa", "#9ad0ea", "#eefaff"][k % 3], 8);
const beamD = (half: 0 | 1 | 2) => (p: Pen) => { const c = "#bfe6f6", h = "#f2fbff"; if (half === 0) { p.poly([[14, 30], [786, 30], [786, 130], [14, 130]], c, 12); p.stroke([[50, 56], [330, 56]], 11, h); p.stroke([[430, 56], [560, 56]], 11, h); } else if (half === 1) { p.poly([[14, 30], [380, 30], [352, 62], [392, 92], [360, 130], [14, 130]], c, 12); p.stroke([[50, 56], [280, 56]], 11, h); } else { p.poly([[402, 30], [786, 30], [786, 130], [382, 130], [414, 94], [374, 64]], c, 12); p.stroke([[470, 56], [660, 56]], 11, h); } };
const weightD = (p: Pen) => { p.arc(120, 62, 34, 36, 180, 360, 20); p.poly([[62, 62], [178, 62], [220, 210], [20, 210]], "#4a4e5e", 12); word1(p, "100", 120, 142, 66, "#f4f0e2", "sans-serif"); };
const hammerD = (p: Pen) => { p.stroke([[120, 300], [120, 80]], 32, INKC); p.stroke([[120, 298], [120, 82]], 18, "#c8924c"); p.poly([[40, 34], [200, 34], [200, 104], [40, 104]], "#6a7486", 12); };
/** things in a butcher's cold store: a side of beef, a ham, a string of sausages */
const meatD = (k: number) => (p: Pen) => { p.arc(150, 40, 20, 26, 180, 420, 11); if (k === 0) { p.poly([[126, 66], [176, 62], [214, 170], [250, 300], [238, 470], [196, 566], [120, 570], [70, 480], [58, 320], [92, 170]], "#c8544c", 13); p.poly([[106, 190], [150, 180], [160, 540], [122, 546], [84, 470], [76, 330]], "#f4dcc4", 7); for (let i = 0; i < 6; i++) p.stroke([[158, 250 + i * 44], [226, 236 + i * 46]], 12, "#f0c8b4"); }
  else if (k === 1) { p.poly([[134, 66], [168, 66], [180, 180], [246, 320], [232, 470], [150, 520], [66, 466], [56, 320], [120, 180]], "#e09078", 13); p.ell(150, 450, 70, 48, "#f8dcc8", 8); p.ell(150, 450, 20, 15, "#f4f0e2", 6); p.stroke([[100, 300], [84, 370]], 12, "#f0b49c"); } else { for (let i = 0; i < 5; i++) { p.ell(150 + (i % 2 ? 26 : -26), 120 + i * 88, 34, 52, "#b8564a", 11); p.stroke([[140 + (i % 2 ? 22 : -22), 96 + i * 88], [134 + (i % 2 ? 22 : -22), 128 + i * 88]], 9, "#e8a090"); } } };
const cleaverD = (p: Pen) => { p.stroke([[60, 300], [60, 190]], 34, INKC); p.stroke([[60, 298], [60, 192]], 20, "#8a4a2c"); p.poly([[36, 30], [170, 30], [176, 190], [36, 190]], "#d0d8e2", 12); p.ell(146, 58, 10, 10, INKC, 0); };
const cigarD = (p: Pen) => { p.poly([[14, 34], [130, 22], [134, 56], [16, 58]], "#8a5a34", 9); p.poly([[116, 22], [140, 22], [144, 56], [118, 56]], "#f07838", 7); };
const vsign = (p: Pen) => { p.stroke([[84, 110], [58, 24]], 40, INKC); p.stroke([[106, 110], [138, 26]], 40, INKC); p.stroke([[84, 110], [58, 26]], 24, "#f8d4bc"); p.stroke([[106, 110], [138, 28]], 24, "#f8d4bc"); p.ell(96, 136, 42, 38, "#f8d4bc", 9); p.stroke([[70, 138], [112, 130]], 8, INKC); };
const shhD = (p: Pen) => { p.stroke([[60, 110], [60, 22]], 38, INKC); p.stroke([[60, 110], [60, 24]], 23, SK[0]); p.ell(64, 134, 40, 34, SK[0], 9); for (const y of [122, 142]) p.stroke([[78, y], [100, y]], 6, INKC); };
/** the plan of the ship; `st` 0..1 stamps it */
const planD = (st: boolean) => (p: Pen) => { const g = p.g; p.poly([[14, 14], [786, 14], [786, 546], [14, 546]], "#3a62a0", 12); g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 3; for (let i = 1; i < 13; i++) { g.beginPath(); g.moveTo(i * 60, 22); g.lineTo(i * 60, 538); g.stroke(); } for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(22, i * 60); g.lineTo(778, i * 60); g.stroke(); } const W = "#eef6ff"; p.stroke([[90, 270], [130, 370], [650, 370], [716, 270], [90, 270]], 11, W); p.stroke([[430, 268], [430, 190], [530, 190], [530, 268]], 11, W); p.stroke([[480, 188], [480, 120]], 9, W); for (let i = 0; i < 6; i++) p.stroke([[150 + i * 86, 320], [190 + i * 86, 320]], 7, W); p.stroke([[90, 440], [716, 440]], 6, W); for (const x of [90, 716]) p.stroke([[x, 422], [x, 458]], 6, W); word1(p, "2,000 FEET", 400, 480, 52, W, "sans-serif");
  if (st) { g.save(); g.translate(400, 290); g.rotate(-0.2); g.strokeStyle = "#f0382e"; g.lineWidth = 18; g.strokeRect(-330, -78, 660, 156); g.fillStyle = "rgba(255,240,230,.9)"; g.fillRect(-320, -68, 640, 136); word1(p, "CANCELLED", 0, 6, 108, "#d8281e", "sans-serif"); g.restore(); } };
const stampD = (p: Pen) => { p.stroke([[250, 0], [190, 150]], 120, INKC); p.stroke([[250, 0], [192, 146]], 96, "#5a6a7a"); p.ell(176, 186, 58, 50, SK[0], 12); p.stroke([[160, 200], [160, 280]], 50, INKC); p.stroke([[160, 200], [160, 280]], 32, "#8a4a2c"); p.poly([[40, 276], [280, 276], [296, 340], [24, 340]], "#a8603a", 12); p.poly([[30, 338], [290, 338], [290, 362], [30, 362]], RED, 9); };
/** the ship model on two stands: the middle droops by `s` */
const sagD = (s: number) => (p: Pen) => { const Y = (x: number) => 60 + s * 190 * (1 - ((x - 500) / 420) ** 2) * (Math.abs(x - 500) < 420 ? 1 : 0) - s * 40 * Math.max(0, (Math.abs(x - 500) - 380) / 100), T: P2[] = [], B: P2[] = []; for (let i = 0; i <= 24; i++) { const x = 20 + i * 40; T.push([x, Y(x)]); B.push([x + (i === 0 ? 24 : i === 24 ? -24 : 0), Y(x) + 96]); } p.poly([...T, ...B.reverse()], "#bfe6f6", 13); for (let i = 1; i < 24; i++) if (i % 3) p.stroke([[20 + i * 40, Y(20 + i * 40) + 22], [48 + i * 40, Y(48 + i * 40) + 22]], 8, "#f2fbff"); const x = 640, y = Y(x); p.poly([[x - 50, y + 4], [x - 44, y - 54], [x + 34, y - 50], [x + 40, y + 8]], "#e4eff6", 11); for (const k of [-3, 0, 3]) { const X = 500 + k * 90; p.poly([[X - 13, Y(X) + 96], [X + 13, Y(X) + 96], [X, Y(X) + 96 + 24 + 40 * s]], "#eefaff", 7); } };
const billD = (n: number) => (p: Pen) => { const H = 120 + n * 66; p.poly([[16, 14], [284, 14], [284, H], [250, H - 18], [216, H], [182, H - 18], [148, H], [114, H - 18], [80, H], [46, H - 18], [16, H]], "#fbf4e2", 11); word1(p, "BILL", 150, 62, 56); for (let i = 0; i < n; i++) { p.stroke([[44, 124 + i * 66], [150, 124 + i * 66]], 10, "#a89a8a"); word1(p, "£".repeat(1 + Math.min(3, i >> 1)), 222, 124 + i * 66, 46, RED); } };
const noteD = (p: Pen) => { p.poly([[10, 60], [146, 30], [150, 36], [288, 60], [288, 200], [150, 178], [10, 200]], "#fbf4e2", 11); p.stroke([[150, 38], [150, 176]], 8, "#a89a8a"); for (let i = 0; i < 4; i++) { p.stroke([[36, 86 + i * 25], [124, 72 + i * 25]], 6, "#5a6a94"); if (i < 3) p.stroke([[176, 74 + i * 25], [262, 88 + i * 25]], 6, "#5a6a94"); } };
const penD = (p: Pen) => { p.poly([[20, 180], [36, 150], [150, 16], [172, 34], [60, 168]], "#2f4a7a", 9); p.poly([[20, 180], [36, 150], [58, 168]], "#f0c850", 6); };
const folderD = (p: Pen) => { p.poly([[14, 40], [110, 40], [130, 14], [220, 14], [230, 40], [386, 40], [386, 286], [14, 286]], "#e0b468", 12); g3(p, () => { p.g.translate(200, 168); p.g.rotate(-0.12); p.g.strokeStyle = RED; p.g.lineWidth = 10; p.g.strokeRect(-140, -44, 280, 88); word1(p, "SECRET", 0, 4, 66, RED, "sans-serif"); }); };
const g3 = (p: Pen, f: () => void) => { p.g.save(); f(); p.g.restore(); };
const tongD = (p: Pen) => { p.stroke([[60, 20], [130, 110], [70, 190]], 15, "#4a4e5e"); p.stroke([[200, 20], [130, 110], [190, 190]], 15, "#4a4e5e"); p.poly([[40, 130], [220, 130], [220, 290], [40, 290]], "#bfe6f6", 12); p.stroke([[66, 156], [150, 156]], 11, "#f2fbff"); p.stroke([[66, 156], [66, 220]], 11, "#f2fbff"); };
const pipeD = (p: Pen) => { p.stroke([[20, 60], [780, 60]], 66, INKC); p.stroke([[24, 60], [776, 60]], 46, "#c87a3c"); p.stroke([[40, 48], [760, 48]], 9, "#f0b070"); for (const x of [40, 400, 760]) p.poly([[x - 18, 22], [x + 18, 22], [x + 18, 98], [x - 18, 98]], "#a85f2c", 9); };
const duckD = (p: Pen) => { p.poly([[20, 120], [6, 84], [60, 100], [140, 92], [150, 60], [200, 60], [206, 120], [170, 164], [60, 164]], "#a87c54", 11); p.ell(172, 54, 38, 36, "#2f7a54", 11); p.poly([[204, 50], [250, 62], [204, 74]], "#f0b040", 9); p.ell(180, 46, 7, 8, "#fff", 4); p.poly([[142, 84], [204, 84], [204, 96], [142, 96]], "#fff", 5); p.poly([[60, 116], [130, 112], [110, 142], [70, 144]], "#8a6040", 8); };
const sunD = (r: number) => (p: Pen) => { for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + r; p.poly([[300 + 170 * Math.cos(a - 0.13), 300 + 170 * Math.sin(a - 0.13)], [300 + (i % 2 ? 250 : 286) * Math.cos(a), 300 + (i % 2 ? 250 : 286) * Math.sin(a)], [300 + 170 * Math.cos(a + 0.13), 300 + 170 * Math.sin(a + 0.13)]], "#ffb52e", 11); } p.ell(300, 300, 150, 150, "#ffd84a", 14); p.ell(262, 256, 44, 34, "#fff2b0", 0); };
const tallyD = (n: number) => (p: Pen) => { p.stroke([[200, 250], [200, 470]], 44, INKC); p.stroke([[200, 250], [200, 468]], 28, "#8a5c3c"); p.poly([[14, 20], [386, 14], [380, 262], [18, 268]], "#d8a868", 13); word1(p, "SUMMERS", 200, 72, 64, "#3a2030", "sans-serif"); for (let i = 0; i < n; i++) p.stroke([[120 + i * 80, 116], [108 + i * 80, 238]], 20, RED); };
const boomD = (k: number) => (p: Pen) => { const C: [number, number, number][] = []; for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.3 * hh(i, k); C.push([300 + 165 * Math.cos(a), 300 + 150 * Math.sin(a), 74 + 34 * hh(i, k + 9)]); } for (const [x, y, r] of C) p.ell(x, y, r + 10, r + 10, INKC, 0); for (const [x, y, r] of C) p.ell(x, y, r, r, "#f0702c", 0); p.ell(300, 300, 176, 164, "#f0702c", 0); for (const [x, y, r] of C) p.ell(300 + (x - 300) * 0.62, 300 + (y - 300) * 0.62, r * 0.8, r * 0.8, "#ffb83a", 0); p.ell(300, 300, 84, 78, "#fff2c0", 0); };
const splashD = (k: number) => (p: Pen) => { const B: [number, number, number][] = []; for (let i = 0; i < 9; i++) { const e = 1 - Math.abs(i - 4) / 4.6; B.push([44 + i * 39, 262 - 150 * e - 26 * hh(i, k), 26 + 15 * hh(i, k + 5)]); } for (const o of [1, 0]) for (const [x, y, r] of B) { p.ell(x, y, r + 7 * o, r + 7 * o, o ? "#5f9cc4" : "#f4fbff", 0); p.poly([[x - r - 7 * o, y], [x + r + 7 * o, y], [x + r * 0.9 + 7 * o, 300], [x - r * 0.9 - 7 * o, 300]], o ? "#5f9cc4" : "#f4fbff", 0); } for (const [x, y, r] of B) p.stroke([[x - 3, y + r * 0.7], [x - 3, 284]], 7, "#bfe0f2"); for (let i = 0; i < 5; i++) p.ell(50 + i * 76, 40 + 60 * hh(i, k + 8), 9, 11, "#f4fbff", 5); };
const foamD = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 20, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.6, "rgba(240,250,255,.6)"); gr.addColorStop(1, "rgba(230,246,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const puddleD = (p: Pen) => { p.ell(200, 200, 190, 170, "#8accee", 0); p.ell(200, 200, 165, 146, "#a8dcf4", 0); p.ell(150, 150, 50, 30, "#e8f8ff", 0); };
const holeD = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 80 : 120; P.push([150 + r * Math.cos(a), 150 + r * Math.sin(a)]); } p.poly(P, "#8abcd8", 10); p.ell(150, 150, 48, 46, "#5a7a94", 7); };
const signQ = (p: Pen) => { p.poly([[12, 12], [588, 12], [588, 228], [12, 228]], "#fbf4e2", 13); p.poly([[30, 30], [570, 30], [570, 210], [30, 210]], null, 6); word1(p, "QUEBEC", 300, 88, 96, "#26396c"); word1(p, "1943", 300, 170, 78, RED); };
const clothD = (p: Pen) => { p.poly([[40, 330], [70, 60], [180, 30], [260, 74], [330, 72], [430, 28], [540, 60], [566, 330], [500, 300], [430, 334], [360, 302], [290, 334], [220, 300], [140, 334], [90, 304]], "#f4eee2", 13); for (const x of [130, 250, 360, 480]) p.stroke([[x, 110], [x - 8, 280]], 8, "#cfc4b4"); };
const token = (sub: boolean) => (p: Pen) => { if (sub) { p.poly([[14, 66], [44, 48], [156, 48], [186, 66], [156, 86], [44, 86]], "#3a404e", 9); p.poly([[78, 48], [84, 22], [116, 22], [120, 48]], "#3a404e", 9); } else { p.poly([[14, 50], [150, 38], [186, 50], [150, 64], [14, 60]], "#fff", 9); p.poly([[70, 50], [104, 4], [122, 4], [116, 50], [122, 96], [104, 96]], "#fff", 9); p.poly([[14, 50], [6, 26], [28, 26], [40, 48]], RED, 7); } };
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
  const ROOMK: Record<number, number> = { 6: 4, 7: 0, 8: 0, 9: 0, 12: 1, 13: 2, 14: 2, 15: 2, 16: 2, 17: 3, 18: 3, 19: 3, 20: 3, 21: 3, 22: 3, 23: 1, 29: 4, 31: 1, 33: 4 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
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
  const night = (pts: [number, number][]) => { for (const [x, z] of pts) glowAt(O3(x, 3.95, z), 2.6); };
  const snowfall = (n: number, cx: number, cz: number, w: number, d: number) => { for (let k = 0; k < n; k++) { const sp = 1.5 + 1.2 * hh(k, 51), u = (((t * sp) / 6 + hh(k, 52)) % 1 + 1) % 1, x = cx + (hh(k, 53) - 0.5) * w + 1.6 * u + 0.2 * Math.sin(t * 2 + k), z = cz + (hh(k, 54) - 0.5) * d, s2 = 0.07 + 0.08 * hh(k, 55); card(out, "flk", 48, 48, flakeD, O3(x, 5.6 * (1 - u), z), s2, s2); } };
  // ---- helpers of this story ----
  const table = (at: V3, spec: string, yaw = 0) => veh("table", spec, at, yaw);
  const shards = (key: string, at: V3, t0: number, n: number, v: number, sz = 0.16) => { const u = t - t0; if (u > 0 && u < 1.3) for (let k = 0; k < n; k++) { const a = -0.3 + 3.75 * hh(k, 61), sp = v * (0.5 + 0.8 * hh(k, 62)), y = at[1] + sp * Math.sin(a) * u - 4.9 * u * u; if (y < at[1] - 1.1) continue; card(out, `shd${k % 6}`, 110, 100, shardD(k % 6), [at[0] + sp * Math.cos(a) * u, y, at[2] + 0.12 + 0.5 * hh(k, 63) * u], sz * (0.6 + 0.8 * hh(k, 64)), sz * 0.9 * (0.6 + 0.8 * hh(k, 64)), { rot: 7 * u * (hh(k, 65) - 0.5) + k }); } void key; };
  const boom = (at: V3, t0: number, w: number, life = 1.5) => { const u = (t - t0) / life; if (u <= 0) return; if (u < 0.5) { const k = 0.35 + 0.65 * Math.min(1, u * 6); card(out, "boom1", 600, 600, boomD(1), at, w * k * (1 + 0.2 * u), w * k * (1 + 0.2 * u), { rot: 0.2 * u }); } for (let k = 0; k < 7; k++) { const u2 = clamp01(u * 1.1 - 0.12); if (u2 <= 0 || u2 >= 1) continue; const a = k * 0.9 + 0.4; card(out, `bsm${k % 5}${q(1 - u2, 10)}`, 400, 300, smokeDraw((k % 5) + 1, q(0.85 * (1 - u2), 10), "84,76,88"), [at[0] + w * 0.42 * Math.cos(a) * (0.5 + u2), at[1] + w * (0.2 + 0.7 * u2) + w * 0.2 * Math.sin(a), at[2] + 0.4 + 0.1 * k], w * (0.45 + 0.5 * u2), w * 0.75 * (0.45 + 0.5 * u2), { soft: true }); } };
  const splash = (k: number, at: V3, t0: number, w: number, life = 1.0) => { const u = (t - t0) / life; if (u <= 0 || u >= 1) return; const h2 = Math.sin(Math.min(1, u * 1.15) * Math.PI) * w * 0.85 + 0.01; if (h2 > 0.04) card(out, `spl${k % 3}`, 400, 300, splashD(k % 3), [at[0], at[1] + h2 / 2 - 0.05 * w, at[2]], w, h2); };
  const wake = (x0: number, z0: number, x1: number, z1: number, n: number, w: number) => { for (let k = 0; k < n; k++) { const u = (((k / n + t * 0.35) % 1) + 1) % 1; card(out, "foam", 400, 400, foamD, O3(lerp(x0, x1, u), 0.12 + 0.012 * k, lerp(z0, z1, u)), w * (0.7 + 0.5 * u), w * (0.7 + 0.5 * u), { flat: true, soft: true }); } };
  const chain = (at: V3, h2: number) => card(out, "chn", 24, 300, (p) => { p.stroke([[12, 0], [12, 300]], 13, INKC); p.stroke([[12, 0], [12, 300]], 5, "#8a94a4"); }, [at[0], at[1] + h2 / 2, at[2]], 0.045, h2);
  const meat = (k: number, x: number, y: number, z: number, w = 0.8) => { const r = 0.035 * Math.sin(t * 1.6 + k * 1.9), at = O3(x, y, z); card(out, `mt${k % 3}`, 300, 600, meatD(k % 3), at, w, w * 2, { rot: r }); chain([at[0] - w * r * 0.9, at[1] + w * 0.93, at[2] - 0.01], O3(0, 3.5, 0)[1] - at[1] - w * 0.93); };
  const gens = (list: readonly (readonly [number, number, number])[], e: (k: number) => Expr, fo: (k: number) => Partial<FrontOpts> = () => ({})) => { for (const [k, x, z] of list) man(20 + k, GEN(k), `gn${k}`, x, z, stand(e(k), { headTilt: ht(k, 4, 4), ...fo(k) })); };
  const jet = (dx: number, y: number, z: number, pitch = 0, roll = 0, yaw = 0) => veh("fighter", "", O3(dx, y, z), yaw, { pitch, roll });
  const farjet = (dx: number, y: number, z: number, pitch = 0, roll = 0, yaw = 0) => veh("fighter", "far", O3(dx, y, z), yaw, { pitch, roll });
  const D = TT.DECK, DESK = "2.3,0.95,0.86,#7a4630,#5a3a2c", LABT = "2.5,0.9,0.72,#c8ccd4,#6a7484";
  const sunAt = (x: number, y: number, z: number, w: number) => card(out, `sun${q(t * 0.35, 24) % 1}`, 600, 600, sunD(q(t * 0.35, 24)), O3(x, y, z), w, w);
  const drip = (n: number, x0: number, x1: number, y0: number, y1: number, z: number, dw = 0.055) => { for (let k = 0; k < n; k++) { const u = (((t * 1.1 + hh(k, 71)) % 1) + 1) % 1; card(out, "drp", 60, 70, drop, O3(lerp(x0, x1, hh(k, 72)), lerp(y0, y1, u * u), z + 0.1 * hh(k, 73)), dw, dw * 1.17); } };
  switch (id) {
    case 1: { // the giant ploughs at the lens
      const cz = -16 + 9 * t; veh("carrier", "", O3(0, 0.25 * Math.sin(t * 1.6), cz)); for (const s2 of [-1, 1]) for (let k = 0; k < 4; k++) { const u = (((t * 1.3 + k / 4) % 1) + 1) % 1, h2 = 5.4 * Math.sin(u * Math.PI) + 0.3; card(out, `spl${k % 3}`, 400, 300, splashD(k % 3), O3(s2 * (5 + 10 * u), h2 / 2 - 0.4, cz + 151 - 12 * u), 8, h2); }
      card(out, "foam", 400, 400, foamD, O3(0, 0.3, cz + 150), 38, 30, { flat: true, soft: true }); for (let k = 0; k < 3; k++) { const u = t + 0.75 - 0.95 * k; if (u > 0) jet(-6 + 3 * k, D + 1.2 + 5.5 * u * u * 0.6, cz + 92 + 42 * u, -0.16 * Math.min(1, u), 0.1 * Math.sin(t * 3 + k)); } jet(-6, D + 1.1, cz + 78); flyers(-20, 11, 168, 4, 9, "#f4f0ea", 2.2); break; }
    case 2: { // the proud captain on his ice
      veh("carrier", "", O3(0, 0, 0)); const at = O3(0.05, D + 0.16 + bobY(0, 5, 0.02), 62); P(1, CAPT, "cap", at, stand(ex<Expr>(t, [0, "proud"], [2.95, "smile_closed"]), { prop: "salute", headTilt: ht(0, 4, 4) })); for (const [k, x, z] of [[0, -1.55, 59.6], [1, 1.75, 59], [2, -2.7, 57]] as const) P(10 + k, SAIL(k), `sl${k}`, O3(x, D + 0.16, z), stand(k === 1 ? "grin" : "smile", { prop: k ? "salute" : null, wave: k ? undefined : wv(k, 6), headTilt: ht(k) })); for (const z of [44, 30, 16]) jet(-7.5, D + 1.3, z, 0, 0, 0.35); flyers(3, D + 9, 30, 4, 7, "#f4f0ea", 1.4); break; }
    case 3: { // summer
      veh("carrier", "", O3(0, 0, 0)); const u = glide01((t - TT.T_SUMMER) / 0.8), at = O3(0.05, D + 0.16 - 0.36 * u, 62); sunAt(-3.2, D + 13.6, 40, 8.2); card(out, "pud", 400, 400, puddleD, O3(0.05, D + 0.25, 62.35), 1.3 + 1.5 * u, 0.9 + 0.8 * u, { flat: true, soft: true }); P(1, CAPT, "cap", at, stand(ex<Expr>(t, [0, "nervous"], [TT.T_SUMMER, "shock"]), { wave: wv(0, 13), headTilt: ht(0, 7, 8) }), B0); sweat(at, 5); splash(1, O3(-0.4, D + 0.2, 62.4), TT.T_SUMMER + 0.05, 0.5, 0.6); splash(2, O3(0.6, D + 0.2, 62.4), TT.T_SUMMER + 0.12, 0.45, 0.6); jet(6.5, D + 1.3 - 0.5 * u, 45, 0.12 * u, 0.12 * u, -0.3); break; }
    case 4: { // the U-boat comes up
      const y = lerp(-6.5, 0, glide01((t - 4.72) / 1.1)) + 0.12 * Math.sin(t * 2.2); veh("uboat", "", O3(0, y, -6)); card(out, "foam", 400, 400, foamD, O3(0, 0.16, 0), 9, 40, { flat: true, soft: true }); for (const [k, x, z] of [[0, 2.6, 6], [1, -2.8, 3], [2, 3.2, -1], [3, -2.4, 9]] as const) splash(k, O3(x, 0, z), 4.8 + 0.13 * k, 3.2, 1.1); for (const [k, x, z] of [[0, -0.32, -3.0], [1, 0.62, -3.7]] as const) P(30 + k, UBO(k), `ub${k}`, O3(x, y + 4.7, z), stand(ex<Expr>(t, [0, "stern"], [5.9, k ? "stern" : "grin"]), { prop: k ? null : "point", headTilt: ht(k, 4, 3), look: 0.3 }), { blob: false, scale: 1.45 }); glowAt(O3(-14, 21, -60), 16); card(out, "moon", 200, 200, (p) => { p.ell(100, 100, 88, 88, "#fff4d0", 0); p.ell(76, 82, 16, 14, "#e8d8a8", 0); p.ell(122, 118, 20, 18, "#e8d8a8", 0); }, O3(-14, 21, -60), 6.5, 6.5); break; }
    case 5: { // torpedoed
      const u = clamp01((t - TT.T_SINK) / 1.8), e = u * u * (3 - 2 * u); veh("cargo", "", O3(0, -4.6 * e, 0), Math.PI / 2 - 0.35, { pitch: -0.3 * e, roll: 0.12 * e }); veh("cargo", "", O3(-26, 0, -62), Math.PI / 2 - 0.2); veh("cargo", "", O3(26, 0, -84), Math.PI / 2 - 0.2); boom(O3(2.4, 4.5, 6), TT.T_SINK - 0.05, 12, 1.9); boom(O3(-7, 6.5, 5), 7.45, 8, 1.7); splash(1, O3(1, 0, 8), TT.T_SINK - 0.02, 15, 1.4); splash(2, O3(-6, 0, 8), 7.42, 9, 1.2); smoke("sk", O3(-3, 9, 2), 6, 2.4, 9, 11, 5, 0, "74,66,78", 0.9);
      for (const [k, x] of [[0, -3.7], [1, -2.6]] as const) P(40 + k, SAIL(k), `sl${k}`, O3(-13 + x * 0.55, 0.42 + 0.1 * Math.sin(t * 3 + k), 41.5), stand("shock", { wave: wv(k, 10), headTilt: ht(k, 6, 7) }), B0); card(out, "raft", 500, 160, (p) => { p.poly([[10, 40], [490, 40], [450, 150], [50, 150]], "#c8743c", 13); p.stroke([[30, 66], [470, 66]], 12, "#f0c088"); }, O3(-14.7, 0.4 + 0.1 * Math.sin(t * 3), 41.8), 2.6, 0.83, { rot: 0.05 * Math.sin(t * 2.4) }); break; }
    case 6: { // the gap on the map
      const M = (u: number, v: number): V3 => O3((u - 0.5) * 3.6, 2.55 + (0.5 - v) * 2.5, -3.3); const w1 = (t - 8.7) * 1.3, r = (k: number) => 0.31 * Math.sin(clamp01(((w1 + k) % 2.2) / 2.2) * Math.PI); wall("tkp", 200, 100, token(false), M(0.13 + r(0), 0.56), 0.3); wall("tkp", 200, 100, token(false), M(0.9 - r(0.7) * 0.85, 0.62), -0.3, { }); for (const [k, u, v] of [[0, 0.5, 0.47], [1, 0.53, 0.62], [2, 0.49, 0.76]] as const) wall("tks", 200, 100, token(true), M(u + 0.015 * Math.sin(t * 2 + k), v), 0.3 * pop(t, 8.95 + 0.18 * k) + 0.001); 
      const pu = clamp01((t - 10.0) / 0.4); P(21, GEN(5), "gn5", O3(-0.66, 0, -2.5), stand(ex<Expr>(t, [0, "stern"], [10.05, "nervous"]), { prop: "point", facing: 1, headTilt: ht(1, 4, 4), look: 0.5 })); if (pu > 0) wall("ring", 300, 300, (p) => p.arc(150, 150, 128, 128, 0, 360, 20, RED), M(0.51, 0.62), 1.15 * (1.25 - 0.25 * pu)); man(9, GEN(1), "gn1", 0.72, -2.4, stand("nervous", { headTilt: ht(4, 6, 5), wave: 0.5, facing: -1 })); break; }
    case 7: { // Pyke
      table(R0(0, 0, -0.55), DESK); const at = R0(0.0, bobY(1, 5, 0.02), -1.4), id2 = t > 12.6; P(1, PYKE, "pyke", at, stand(ex<Expr>(t, [0, "neutral"], [11.9, "nervous"], [12.6, "shock"], [12.95, "grin"]), { wave: id2 ? 0.96 : q(0.5 + 0.1 * Math.sin(t * 6), 12), headTilt: ht(0, id2 ? 4 : 8, 4), look: q(0.4 * Math.sin(t * 2.2), 4) })); if (id2) { popF("blb", 200, 260, (p) => { p.ell(100, 92, 72, 74, "#ffe06a", 13); p.poly([[70, 158], [130, 158], [126, 214], [74, 214]], "#a8b0bc", 11); p.stroke([[78, 100], [90, 128], [100, 104], [110, 128], [122, 100]], 8, "#e8902c"); }, R0(0.52, 2.62, -1.5), 0.36, 12.6); glowAt(R0(0.52, 2.62, -1.55), 1.1); }
      for (let k = 0; k < 6; k++) { const u = clamp01((t - 11.5 - 0.17 * k) / 0.75); if (u > 0 && u < 1) card(out, `ppr${k % 2}`, 200, 150, (p) => { p.poly([[14, 20], [186, 14], [180, 136], [20, 130]], "#fbf4e2", 10); for (let i = 0; i < 3; i++) p.stroke([[40, 46 + i * 26], [150, 44 + i * 26]], 7, "#5a6a94"); }, R0(-0.3 + (k % 2 ? 1.2 : -0.9) * u, 1.2 + 1.9 * u - 2.4 * u * u, -0.7 + 0.5 * u), 0.3, 0.22, { rot: 5 * u + k }); } held("nte", 300, 230, noteD, R0(-0.45, 0, -0.45), 0, 1.0, 0.0, 0.42); motes(9, 176 - 176 + 6000, 1.8, 4000 - 0.6, 2.4); break; }
    case 8: { // an airfield afloat
      table(R0(0, 0, -0.9), DESK); veh("trough", "#7cc4e0", R0(0, 0.86, -0.85), 0, { s: 0.92 }); const b2 = 0.02 * Math.sin(t * 4), dip = 0.05 * Math.exp(-Math.max(0, t - TT.T_PARK - 0.25) * 5) * (t > TT.T_PARK + 0.25 ? 1 : 0); card(out, "brd", 600, 130, board, R0(0, 1.3 + b2 - dip, -0.72), 1.25, 0.27, { rot: 0.03 * Math.sin(t * 3) }); const u = glide01((t - TT.T_PARK + 0.15) / 0.4); const px = lerp(-0.85, -0.3, u), py = lerp(1.98, 1.51, u) + b2 - dip; card(out, "toy", 290, 180, toyPlane, R0(px, py, -0.66), 0.5, 0.31, { rot: lerp(-0.25, 0.02, u) }); if (t > TT.T_PARK + 0.25) splash(1, R0(0.42, 1.27, -0.42), TT.T_PARK + 0.25, 0.45, 0.6), splash(2, R0(-0.62, 1.27, -0.42), TT.T_PARK + 0.27, 0.4, 0.6);
      P(1, PYKE, "pyke", R0(0.4, 0.12 + bobY(1, 6, 0.02), -1.6), stand(ex<Expr>(t, [0, "smile"], [TT.T_PARK + 0.2, "grin"], [15.0, "proud"]), { wave: wv(0, 6), headTilt: ht(0, 6, 5) })); break; }
    case 9: { // out of ice
      table(R0(0, 0, -0.9), DESK); const u = clamp01((t - TT.T_ICE + 0.2) / 0.2), y = 0.86 + 1.4 * (1 - u * u); if (t > TT.T_ICE - 0.2) veh("block", "ice", R0(0.34, y, -0.8), 0.28, { s: 0.95 }); shards("ib", R0(0.34, 1.0, -0.4), TT.T_ICE, 12, 2.1, 0.14); smk("ib", R0(0.34, 1.0, -0.35), TT.T_ICE, 0.8); P(1, PYKE, "pyke", R0(-0.42, 0.1 + bobY(1, 9, 0.03), -1.5), stand(ex<Expr>(t, [0, "grin"], [TT.T_ICE, "laugh"]), { wave: t < TT.T_ICE ? q(0.75 + 0.2 * u, 12) : wv(0, 9), headTilt: ht(0, 7, 7) })); drip(4, 0.1, 0.6, 1.3, 0.9, -0.38); break; }
    case 10: { // the scale of it
      veh("carrier", "", O3(0, 0, 0)); veh("cargo", "", O3(52, 0, 96), 0.05); veh("cargo", "", O3(-46, 0, 118), -0.05); veh("cargo", "", O3(64, 0, 10), 0.05); card(out, "foam", 400, 400, foamD, O3(0, 0.3, 150), 40, 34, { flat: true, soft: true }); for (const s2 of [-1, 1]) wake(s2 * 14, 142, s2 * 40, 40, 6, 20); for (let k = 0; k < 6; k++) farjet(-8.5, D + 1.3, 60 - 22 * k, 0, 0, 0.3); for (let k = 0; k < 3; k++) farjet(-12 + 12 * k + 10 * (t - 17.4), 42 + 3 * k, 90 - 9 * k + 14 * (t - 17.4), 0, -0.15, 0.6); break; }
    case 11: { // forty feet thick
      veh("carrier", "", O3(0, 0, 0)); const t0 = TT.T_WALL + 0.25, u = clamp01((t - 19.55) / (t0 - 19.55)); if (u < 1) for (let k = 0; k < 5; k++) card(out, "foam", 400, 400, foamD, O3(lerp(42, 24, u) + 1.6 * k, 0.2 + 0.01 * k, lerp(74, 60, u) + 1.25 * k), 2.6 - 0.3 * k, 2.6 - 0.3 * k, { flat: true, soft: true }); boom(O3(25.6, 5.2, 60), t0, 8, 1.3); splash(0, O3(27, 0, 60), t0, 9, 1.0); if (t > t0 + 0.35) card(out, "hole", 300, 300, holeD, O3(23.25, 5.2, 60), 2.0, 2.0, { yaw: Math.PI / 2 }); shards("wl", O3(26, 6, 60.5), t0, 10, 7, 0.8); for (const [k, z] of [[0, 57], [1, 60.6], [2, 64]] as const) P(10 + k, SAIL(k), `sl${k}`, O3(22.3, D, z), stand(ex<Expr>(t, [0, "neutral"], [t0, "shock"], [t0 + 0.55, "laugh"]), { wave: wv(k, 9), headTilt: ht(k, 6, 7) }), { scale: 1.5, blob: false }); break; }
    case 12: { // Churchill loved it
      table(R1(0, 0, -0.7), DESK); const l = t > TT.T_LOVE - 0.1, at = R1(0.02, bobY(1, l ? 9 : 4, l ? 0.05 : 0.02), -1.6); P(1, CHUR, "chur", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_LOVE - 0.1, "laugh"]), { wave: l ? 0.96 : 0.45, headTilt: ht(0, 5, l ? 7 : 3) })); if (l) held("vsg", 190, 180, vsign, at, 0.4, 1.53, 0.16, 0.32); held("cgr", 160, 80, cigarD, at, -0.24, 1.37, 0.16, 0.26, { rot: 2.95 }); for (let k = 0; k < 4; k++) { const u = (((t * 0.6 + k / 4) % 1) + 1) % 1; card(out, `csm${k % 3}${q(1 - u, 8)}`, 400, 300, smokeDraw(k % 3 + 1, q(0.6 * (1 - u), 10), "236,232,226"), near(at, -0.42 - 0.1 * u, 1.46 + 0.55 * u, 0.1), 0.14 + 0.24 * u, 0.1 + 0.18 * u, { soft: true }); } held("sgm", 1000, 360, sagD(0), R1(0.05, 0, -0.45), 0, 0.98, 0, 0.95); break; }
    case 13: { // plain ice cracks
      const c = t > TT.T_CRACK, u = clamp01((t - TT.T_CRACK) / 0.35), f2 = u * u; for (const s2 of [-1, 1]) table(R2(s2 * 0.78, 0, -0.75), "0.42,0.6,1.0,#c8ccd4,#6a7484"); if (!c) { card(out, "bm0", 800, 160, beamD(0), R2(0, 1.12, -0.6), 1.9, 0.38); } else { card(out, "bm1", 800, 160, beamD(1), R2(-0.02, 1.12 - 0.28 * f2, -0.6), 1.9, 0.38, { rot: -0.36 * f2 }); card(out, "bm2", 800, 160, beamD(2), R2(0.02, 1.12 - 0.28 * f2, -0.58), 1.9, 0.38, { rot: 0.36 * f2 }); } const wy = t < 24.0 ? 1.45 + 0.8 * (1 - glide01((t - 23.2) / 0.7)) : 1.45 - 1.2 * f2; card(out, "wgt", 240, 230, weightD, R2(0, wy, -0.56), 0.42, 0.4, { rot: 0.4 * f2 }); shards("bm", R2(0, 1.1, -0.5), TT.T_CRACK, 14, 2.4, 0.13); smk("bm", R2(0, 1.15, -0.45), TT.T_CRACK, 0.9); for (const [k, x] of [[0, -0.5], [1, 0.52]] as const) P(50 + k, SCI(k), `sc${k}`, R2(x, 0, -1.6), stand(ex<Expr>(t, [0, k ? "nervous" : "neutral"], [TT.T_CRACK, "shock"], [24.95, "dazed"]), { wave: c ? wv(k, 11) : 0.6, headTilt: ht(k, 6, 6), facing: k ? -1 : 1 })); break; }
    case 14: { // wood pulp in, pykrete out
      table(R2(0, 0, -0.9), LABT); const done = t > TT.T_PYK - 0.12; if (!done) { veh("trough", t > 26.1 ? "#d8c49a" : "#9cd4ec", R2(0.12, 0.72, -0.85), 0, { s: 0.85 }); for (let k = 0; k < 16; k++) { const u = (((t * 1.9 + k / 16) % 1) + 1) % 1; if (t > 25.4) card(out, "chp" + (k % 2), 40, 26, (p) => p.poly([[4, 6], [34, 4], [36, 20], [8, 22]], k % 2 ? "#d8a860" : "#b8803c", 5), R2(-0.06 + 0.2 * hh(k, 74) + 0.12 * u, 1.72 - 0.62 * u, -0.58), 0.07, 0.045, { rot: 9 * u + k }); } held("sck", 230, 310, sackD, R2(-0.3, 0, -0.75), 0.05, 2.0, 0, 0.42, { rot: -1.9 + 0.08 * Math.sin(t * 9) }); const a = Math.sin(t * 5); held("pdl", 120, 400, paddleD, R2(0.45, 0, -0.95), 0.12 * a, 1.42, 0, 0.26, { rot: 0.25 * a }); } else { const k = pop(t, TT.T_PYK - 0.12); veh("block", "pyk", R2(0, 0.72, -0.8), 0.25 + 0.0 * t, { s: 1.0 * Math.max(0.05, k) }); smk("pk", R2(0, 1.1, -0.3), TT.T_PYK - 0.12, 1.3); }
      for (const [k2, x] of [[0, -0.62], [1, 0.6]] as const) P(50 + k2, SCI(k2), `sc${k2}`, R2(x, bobY(k2, 7, 0.03), -1.75), stand(ex<Expr>(t, [0, k2 ? "smile" : "neutral"], [TT.T_PYK - 0.1, "laugh"]), { wave: done ? wv(k2, 9) : 0.86, headTilt: ht(k2, 6, 5), facing: k2 ? -1 : 1 })); if (done) { const h2 = clamp01((t - 27.5) / 0.14), at = R2(0, 0, -0.3); if (t < 27.95) held("hmr", 240, 310, hammerD, at, 0.35 - 0.1 * h2, 1.98 - 0.32 * h2, 0.1, 0.42, { rot: 0.9 - 0.7 * h2 + 1.0 * clamp01((t - 27.66) / 0.25) }); smk("hm", R2(0.1, 1.45, -0.2), 27.64, 0.6); } break; }
    case 15: { // secret
      const p2 = glide01((t - 28.0) / 0.45), at = R2(0.05, 0, 0.35); P(50, SCI(0), "sc0", at, stand(ex<Expr>(t, [0, "nervous"], [28.75, "stern"], [29.4, "nervous"]), { look: q(0.8 * Math.sin(t * 3.1), 4), headTilt: ht(0, 6, 3) })); if (t > 28.3) held("shh", 120, 180, shhD, at, 0.06, lerp(0.8, 1.3, glide01((t - 28.3) / 0.3)), 0.14, 0.17); meat(0, -0.42 - 0.24 * p2, 1.62, 0.75, 0.74); meat(1, 0.5 + 0.2 * p2, 1.6, 0.85, 0.72); meat(2, -1.4, 1.8, -0.5); meat(1, 1.45, 1.85, -0.7); meat(0, 0.75, 1.9, -1.6); break; }
    case 16: { // under the meat market
      for (let k = 0; k < 5; k++) for (const s2 of [-1, 1]) { meat(k + (s2 > 0 ? 1 : 0), s2 * 1.1, 2.12, 0.9 - 0.85 * k, 0.86); meat(k + (s2 > 0 ? 2 : 3), s2 * 2.6, 2.1, 0.5 - 0.85 * k, 0.86); } table(R2(0.15, 0, -1.7), "1.5,0.7,0.8,#c8ccd4,#6a7484"); veh("block", "pyk", R2(0.42, 0.8, -1.65), 0.3, { s: 0.95 }); P(50, SCI(1), "sc1", R2(0.42, 0, -2.45), stand(ex<Expr>(t, [0, "smile"], [31.6, "nervous"]), { wave: wv(1, 7), headTilt: ht(1, 6, 5) })); const bx2 = lerp(-1.35, -0.6, glide01((t - 30.2) / 1.2)), at = R2(bx2, bobY(2, 8, 0.03), -1.0); P(60, BUTCH, "btch", at, stand(ex<Expr>(t, [0, "whistle"], [31.6, "grin"]), { wave: 0.85, headTilt: ht(2, 5, 5) })); tool("clv", 200, 310, cleaverD, at, 0.34, q(0.12 * Math.sin(t * 6), 24), 60, 260); motes(10, OX + 6000, 1.6, 4000 - 0.5, 2.4, "rgba(240,250,255,.85)"); break; }
    case 17: { // the trolley comes in
      const x = lerp(-1.5, 0.16, glide01((t - 33.2) / 1.9)); veh("trolley", "", R3(x, 0, -0.85)); for (const s2 of [-1, 1]) card(out, "clt", 600, 350, clothD, R3(x + s2 * 0.4, 1.16, -0.75), 0.84, 0.72); P(2, MOUNT, "mnt", R3(x - 0.72, bobY(0, 8, 0.03), -1.25), { mode: "stroll", phase: q((t * 1.3) % 1, 24), expr: "proud", headTilt: ht(0, 4, 4) }); gens([[0, 0.72, -2.3], [1, 1.5, -2.5], [5, 0.05, -2.55]], (k) => (k === 1 ? "neutral" : t > 34.6 ? "nervous" : "smile"), (k) => ({ facing: -1, wave: k === 1 ? wv(k, 5) : undefined })); table(R3(0.3, 0, 0.75), "0.95,0.45,0.6,#a86f42,#6a4430"); wall("qbc", 600, 240, signQ, R3(0.3, 0.79, 0.78), 0.72); break; }
    case 18: { // two blocks, all eyes on them
      veh("trolley", "", R3(0, 0, -0.75)); const o1 = clamp01((t - 37.45) / 0.35); if (o1 > 0) { veh("block", "ice", R3(-0.42, 0.8, -0.75), 0.15); veh("block", "pyk", R3(0.42, 0.8, -0.75), -0.15); } if (o1 < 1) for (const s2 of [-1, 1]) card(out, "clt", 600, 350, clothD, R3(s2 * (0.4 + 1.1 * o1), 1.16 + 1.2 * Math.sin(o1 * 2), -0.2), 0.84, 0.72, { rot: s2 * -1.2 * o1 }); P(2, MOUNT, "mnt", R3(0.02, bobY(0, 6, 0.03), -1.6), stand(ex<Expr>(t, [0, "smile"], [37.5, "proud"]), { wave: o1 > 0 ? 0.95 : 0.6, headTilt: ht(0, 5, 5) })); gens([[0, -1.05, -1.9], [1, 1.1, -1.95], [2, -0.72, -2.7], [3, 0.72, -2.75], [4, -1.75, -2.5], [5, 1.8, -2.5]], (k) => (t > 37.6 ? (k % 2 ? "shock" : "nervous") : "neutral"), (k) => ({ facing: k % 2 ? -1 : 1, wave: t > 37.7 && k < 2 ? 0.55 : undefined })); break; }
    case 19: { // out comes the gun
      const u = glide01((t - TT.T_GUN) / 0.28), at = R3(0.12, 0, -1.5); P(2, MOUNT, "mnt", at, stand(ex<Expr>(t, [0, "smile"], [TT.T_GUN, "proud"], [40.9, "grin"]), { wave: q(lerp(0.3, 0.92, u), 16), headTilt: ht(0, 5, 4) })); if (u > 0.05) tool("pst", 300, 190, pistolD, at, 0.44, lerp(-0.8, 0.12, u), 108, 136, 0.39, lerp(0.7, 1.3, u)); gens([[0, -0.06, -2.6], [1, 1.95, -2.3], [2, -1.5, -2.6]], (k) => (t > TT.T_GUN + 0.12 ? "shock" : k ? "neutral" : "smile"), (k) => ({ wave: t > TT.T_GUN + 0.12 ? wv(k, 12) : undefined })); break; }
    case 20: case 21: { // bang, and bang
      const ice = id === 20, t0 = ice ? TT.T_BANG1 : TT.T_BANG2, hit = t > t0, kk = Math.exp(-Math.max(0, t - t0) * 7) * (hit ? 1 : 0), BX = 0.42, at = R3(-0.62, 0, -0.95); veh("trolley", "", R3(BX, 0, -0.8), 0, { s: 0.92 }); if (!ice || !hit) veh("block", ice ? "ice" : "pyk", R3(BX + 0.03 * kk, 0.74, -0.8), 0.3 - 0.06 * kk, { s: 1.12 }); P(2, MOUNT, "mnt", at, stand(ex<Expr>(t, [0, "stern"], [t0, "shock"], [t0 + 0.4, ice ? "proud" : "nervous"]), { prop: "point", facing: 1, headTilt: q(-5 * kk, 1), tilt: q(-4 * kk, 1) })); const gx = -0.62 + 0.52 - 0.07 * kk; card(out, "pst", 300, 190, pistolD, R3(gx, 1.3 + 0.05 * kk, -0.78), 0.4, 0.253, { rot: 0.25 * kk }); if (hit && t < t0 + 0.13) card(out, "fls", 400, 400, flashD, R3(gx + 0.32, 1.36, -0.72), 0.55, 0.55); 
      if (ice) { shards("ic", R3(BX, 1.05, -0.6), t0, 34, 3.4, 0.2); smk("ic", R3(BX, 1.05, -0.45), t0, 0.9); if (t > t0 + 0.3) for (let k = 0; k < 6; k++) card(out, `shd${k}`, 110, 100, shardD(k), R3(BX - 0.4 + 0.16 * k, 0.81 + 0.03 * (k % 2), -0.6), 0.16, 0.14, { rot: k }); } else { smk("pk", R3(BX - 0.3, 1.1, -0.42), t0, 0.8); for (let k = 0; k < 9; k++) { const u = (t - t0) / 0.5; if (u > 0 && u < 1) card(out, "spk", 60, 60, (p) => p.poly([[30, 2], [37, 23], [58, 30], [37, 37], [30, 58], [23, 37], [2, 30], [23, 23]], "#ffd84a", 0), R3(BX - 0.35 - 0.8 * u * Math.cos(k * 0.5 - 1.4), 1.1 + 0.8 * u * Math.sin(k * 0.5 - 1.4) - 0.5 * u * u, -0.4), 0.1 * (1 - u) + 0.02, 0.1 * (1 - u) + 0.02); } const v = (t - t0 - 0.02) * 1.6; if (v > 0 && v < 1.1) for (let k = 0; k < 5; k++) { const w = Math.max(0, v - 0.05 * k); card(out, k ? "blt" + k : "blt", 140, 90, k ? (p) => p.ell(70, 45, 34 - 5 * k, 18 - 2 * k, "#fff2c8", 0) : bulletD, R3(BX - 0.3 + 1.0 * Math.sin(w * 5) * w, 1.15 + 0.85 * w, -0.38), 0.17, 0.11, { rot: 1.2 + 2 * w }); } } gens(ice ? [[0, 0.55, -2.5], [1, 1.3, -2.35], [5, -1.4, -2.7]] : [[1, 1.95, -2.35], [5, -1.4, -2.7]], () => (hit ? "shock" : "nervous"), (k) => ({ wave: hit ? wv(k, 13) : 0.4, tilt: hit ? q(4 * Math.sin(t * 9 + k), 1) : 0 })); if (!ice) man(20, GEN(0), "gn0", 0.72, -2.4, stand(hit ? "shock" : "nervous", { wave: hit ? wv(0, 13) : 0.4, headTilt: ht(0, 6, 6) }), 0.12 + 0.42 * glide01((t - t0) / 0.18)); break; }
    case 22: { // round and round their legs
      const L2 = [[0, -0.86], [1, -0.28], [5, 0.3], [3, 0.88]] as const, a = (t - 45.4) * 5.2, B = (u: number): [number, number, number] => [1.0 * Math.sin(u * 0.8), 0.42 + 0.17 * Math.sin(u * 2.3), -1.2 + 0.3 * Math.cos(u * 0.8)]; const [bx1, by1] = B(a); for (const [k, x] of L2) { const j = Math.max(0, 1 - Math.abs(bx1 - x) / 0.55); man(20 + k, GEN(k), `gn${k}`, x, -1.55, stand("shock", { wave: wv(k, 13), headTilt: ht(k, 7, 9), tilt: q(4 * Math.sin(t * 11 + k), 1) }), 0.42 * j * j * (3 - 2 * j)); } for (let k = 8; k >= 0; k--) { const [x, y, z] = B(a - 0.11 * k); if (k) card(out, `tr${k}`, 80, 80, (p) => p.ell(40, 40, 34 - 3 * k, 34 - 3 * k, `rgba(255,240,190,${(0.85 - 0.08 * k).toFixed(2)})`, 0), R3(x, y, z + 0.3), 0.13, 0.13, { soft: true }); else { const [x2] = B(a + 0.05); card(out, "blt", 140, 90, bulletD, R3(x, y, z + 0.32), x2 > x ? 0.28 : -0.28, 0.18, { rot: 0.4 * Math.cos(a * 2.3) * (x2 > x ? 1 : -1) }); } } void by1; break; }
    case 23: { // like an angry bee
      table(R1(0, 0, -0.75), DESK); const wr = Math.sin(t * 11), at = R1(0.02, 0, -1.6), b2 = t > TT.T_BEE - 0.3; P(21, BROOK, "brk", at, stand(ex<Expr>(t, [0, "stern"], [48.6, "nervous"], [TT.T_BEE, "angry"]), { wave: 0.5, headTilt: ht(0, 4, 4), look: b2 ? q(Math.sin(t * 5), 4) : 0 })); held("nte", 300, 230, noteD, R1(0.02, 0, -0.45), 0, 1.0, 0, 0.62); held("pen", 190, 200, penD, R1(0.12, 0, -0.42), 0.1 + 0.05 * wr, 1.17 + 0.015 * wr, 0.05, 0.24); for (let k = 5; k >= 0; k--) { const a = (t - 0.045 * k) * 4.4, x = 0.55 * Math.cos(a), y = 1.98 + 0.2 * Math.sin(a * 1.7), z = -1.3 + 0.25 * Math.sin(a), l = Math.sin(a) > 0; if (k) card(out, `tr${k + 2}`, 80, 80, (p) => p.ell(40, 40, 34 - 3 * (k + 2), 34 - 3 * (k + 2), `rgba(255,240,190,${(0.85 - 0.08 * (k + 2)).toFixed(2)})`, 0), R1(x, y, z), 0.09, 0.09, { soft: true }); else { const w = l ? -0.34 : 0.34; card(out, `bee${ri(t * 24) % 2}`, 200, 140, beeD(ri(t * 24) % 2), R1(x, y, z + 0.02), w, 0.24); } } break; }
    case 24: { // the lake
      veh("model", "build", O3(0, 0, -8)); for (const [k, x, z, d] of [[0, -4.5, -1.6, 1], [1, 4.2, -2.6, -1], [2, -1, 0.6, 1], [3, 1.8, 1.6, -1]] as const) { const at = O3(x + d * 0.9 * (t - 50), 0.02, z); walker(70 + k, CO(k), `co${k}`, at, d, 0, k % 2 ? "whistle" : "neutral", 1.4); if (k % 2 === 0) held("tng", 260, 300, tongD, at, 0.35 * d, 0.8, 0.1, 0.55); } for (const [k, x, z] of [[4, -3, -7.6], [5, 3.6, -9.6]] as const) P(70 + k, CO(k), `co${k}`, O3(x, 2.5 - (k === 5 ? 0 : 0.8), z), stand("neutral", { wave: wv(k, 7), headTilt: ht(k) }), B0); smoke("ch", O3(9.5, 0.6, -5), 5, 4, 2.2, 5, 2, 0, "214,216,226", 0.7); snowfall(46, 0, 3, 16, 16); flyers(0, 15, -30, 4, 10); break; }
    case 25: { // carrying ice
      const x = lerp(-0.55, 0.28, (t - 52.1) / 1.7), y0 = 0.36; for (const [k, dx] of [[1, -0.66], [2, 0.66]] as const) P(70 + k, CO(k), `co${k}`, O3(x + dx, y0 + bobY(k, 9, 0.04), 4.45), { mode: "stroll", phase: q((t * 1.4 + 0.5 * k) % 1, 24), expr: k === 1 ? "pained" : "nervous", headTilt: ht(k, 5, 6), facing: k === 1 ? 1 : -1 }); held("tng", 260, 300, tongD, O3(x, y0, 4.6), 0, 0.92 + 0.03 * Math.sin(t * 9), 0, 0.78, { rot: 0.05 * Math.sin(t * 6) }); sweat(O3(x - 0.66, y0, 4.45), 2); veh("model", "build", O3(1.5, 0, -11)); man(4, CO(3), "co3", -2.4, -1.5, stand("neutral", { wave: wv(1, 7), headTilt: ht(2) }), 0.02); snowfall(40, 0, -0.5, 10, 8); break; }
    case 26: { // the model takes shape
      veh("model", "build", O3(0, 0, -8)); for (const [k, x, y, z] of [[0, 2.95, 0.02, -3.4], [4, 1.95, 0.02, -2.9], [3, 7.4, 0.02, -2.6]] as const) { const at = O3(x, y + bobY(k, 6, 0.03), z); P(70 + k, CO(k), `co${k}`, at, stand(k === 4 ? "smile" : "neutral", { wave: wv(k, 9), headTilt: ht(k, 5, 6), facing: -1 })); if (k !== 4) tool("hmr", 240, 310, hammerD, at, 0.42, q(0.5 * Math.sin(t * 9 + k), 16), 120, 260); } veh("block", "ice", O3(3.65, 0.02, -2.3), 0.4, { s: 1.4 }); veh("block", "ice", O3(4.95, 0.02, -2.0), 0.1, { s: 1.4 }); snowfall(40, 2, 3, 12, 12); break; }
    case 27: { // nobody told them
      veh("model", "build", O3(0.5, 0, -10)); const kn = t > 57.0; for (const [k, x] of [[0, -0.68], [4, 0.04]] as const) P(70 + k, CO(k), `co${k}`, O3(x, 0.36, 6.0), stand(ex<Expr>(t, [0, "neutral"], [56.3, k ? "nervous" : "dazed"], [57.8, k ? "shock" : "nervous"]), { wave: q(0.62 + 0.05 * Math.sin(t * 5 + k), 12), headTilt: q((k ? 9 : -9) * Math.sin((t - 55.4) * 2.4), 3), look: kn ? 0.7 : 0, facing: k ? -1 : 1 })); const at = O3(0.76, 0.36, 5.7); P(80, FOREM, "frm", at, stand(ex<Expr>(t, [0, "whistle"], [57.7, "nervous"]), { headTilt: ht(3, 5, 4), look: q(Math.sin(t * 3), 4) })); held("fld", 400, 300, folderD, at, 0.02 + 0.03 * Math.sin(t * 7), 0.98 - 0.1 * glide01((t - 57.6) / 0.3), 0.14, 0.62, { rot: 0.06 * Math.sin(t * 6) }); if (kn) sweat(at, 3); snowfall(34, 0, 1.2, 10, 7); break; }
    case 28: { // and it floated
      const b2 = 0.13 * Math.sin((t - 58) * 3.2); veh("model", "done", O3(0, b2, -8), 0, { roll: 0.015 * Math.sin(t * 2.6) }); for (const s2 of [-1, 1]) splash(s2 + 1, O3(s2 * 6.6, 0, -4.2), TT.T_FLOAT - 0.1, 3.0, 1.1); wake(-8, -4.1, 8, -4.1, 9, 2.6); for (const [k, x, z, y] of [[0, -2.8, -0.4, 0.57], [1, -2.3, 4.9, 0.36], [2, -1.62, 5.0, 0.36], [4, -0.95, 4.7, 0.36]] as const) P(70 + k, CO(k), `co${k}`, O3(x, y + 0.28 * Math.abs(Math.sin(t * 6 + k)) * clamp01((t - TT.T_FLOAT + 0.1) * 5), z), stand(ex<Expr>(t, [0, "nervous"], [TT.T_FLOAT, k % 2 ? "laugh" : "grin"]), { wave: t > TT.T_FLOAT - 0.1 ? 0.96 : 0.4, headTilt: ht(k, 6, 7) })); flyers(0, 9, -20, 4, 8); break; }
    case 29: { // the sag
      table(R4(-0.0, 0, -0.75), "2.5,0.9,0.78,#8a5a3c,#5a3a2c"); const g2 = q(glide01((t - TT.T_SAG + 0.1) / 0.95), 12); for (const s2 of [-1, 1]) card(out, "std", 120, 120, (p) => p.poly([[30, 12], [90, 12], [108, 112], [12, 112]], "#8a94a4", 11), R4(s2 * 0.8, 0.95, -0.62), 0.3, 0.34); card(out, `sag${g2}`, 1000, 360, sagD(g2), R4(0, 1.18, -0.55), 1.95, 0.7); drip(4 + Math.round(4 * g2), -0.4, 0.4, 1.0, 0.8, -0.45); gens([[4, -0.62, -1.7], [3, 0.6, -1.75]], (k) => ex<Expr>(t, [0, "neutral"], [TT.T_SAG, "nervous"], [62.0, k === 3 ? "shock" : "sad"]), (k) => ({ wave: t > TT.T_SAG ? wv(k, 7) : 0.4, facing: k === 3 ? -1 : 1 })); P(1, PYKE, "pyke", R4(0.0, 0, -2.35), stand(ex<Expr>(t, [0, "proud"], [TT.T_SAG + 0.2, "pained"]), { headTilt: ht(0, 5, 5) })); break; }
    case 30: { // a giant freezer
      veh("carrier", "", O3(0, 0, 0)); veh("freezer", "", O3(1.6, D + 0.02, 57)); const at = O3(-1.35, D + 0.16, 64.2); P(90, SAIL(0), "sl0", at, stand("pained", { prop: "hug", tilt: q(1.8 * Math.sin(t * 34), 1), headTilt: ht(1, 4, 9) })); for (let k = 0; k < 6; k++) { const u = (((t * 0.7 + k / 6) % 1) + 1) % 1; card(out, `frs${k % 4}${q(1 - u, 8)}`, 400, 300, smokeDraw(k % 4 + 1, q(0.75 * (1 - u) * Math.min(1, u * 6), 10), "226,244,255"), O3(1.6 + (k % 2 ? 1.3 : -1.3) - 1.2 * u, D + 3.0 - 1.2 * u, 58.6 + 3.2 * u), 1.0 + 1.6 * u, 0.75 + 1.2 * u, { soft: true }); } for (let k = 0; k < 14; k++) { const u = (((t * 0.8 + hh(k, 81)) % 1) + 1) % 1; card(out, "flk", 48, 48, flakeD, O3(1.6 - 4.5 * u + 2 * hh(k, 82), D + 3.6 * hh(k, 83) + 0.4, 58.6 + 5 * u), 0.14, 0.14); } break; }
    case 31: { // the price
      table(R1(0, 0, -0.75), DESK); const n = Math.min(6, 1 + Math.floor((t - 64.95) / 0.26)); P(1, CHUR, "chur", R1(-0.28, 0, -1.6), stand(ex<Expr>(t, [0, "neutral"], [65.3, "nervous"], [65.75, "shock"]), { wave: t > 65.7 ? wv(0, 12) : 0.45, headTilt: ht(0, 6, 6), look: 0.6 })); const g2 = 1 + 0.12 * Math.exp(-(((t - 64.95) % 0.26) + 0.26) % 0.26 * 16); const hgt = (140 + n * 66) / 300 * 0.52; card(out, `bll${n}`, 300, 140 + n * 66, billD(n), R1(0.36, 0.9 + hgt / 2, -0.5), 0.52 * g2, hgt); for (let k = 0; k < n * 2; k++) veh("bank", "", R1(-0.62, 0.86 + 0.131 * Math.floor(k / 2), -0.42 - 0.3 * (k % 2)), 0.1 * (hh(k, 5) - 0.5), { s: 0.98 }); break; }
    case 32: { // planes with longer legs
      veh("carrier", "", O3(0, 0, 0)); const z = -46 + 39 * (t - 66.2); veh("bomber", "", O3(0.5 + 0.8 * Math.sin(t * 1.4), 30.5 + 0.5 * Math.sin(t * 2), z), 0.03, { roll: 0.06 * Math.sin(t * 1.7) }); veh("bomber", "", O3(-17, 38, z - 34), 0.03); veh("bomber", "", O3(18, 41, z - 48), 0.03); for (const z2 of [26, 6, -14]) jet(-8, D + 1.3, z2, 0, 0, 0.3); flyers(6, 24, 20, 3, 8, "#f4f0ea", 1.4); break; }
    case 33: { // cancelled
      table(R4(0, 0, -0.75), "2.5,1.5,0.9,#8a5a3c,#5a3a2c"); const st2 = t > TT.T_CANC, u = t < TT.T_CANC ? 1 - clamp01((t - TT.T_CANC + 0.22) / 0.22) : glide01((t - TT.T_CANC - 0.14) / 0.4); card(out, `pln${st2}`, 800, 560, planD(st2), R4(0, 0.945, -0.72), 0.98, 0.686, { flat: true }); if (t > 69.2) card(out, "stmp", 320, 380, stampD, R4(0.05 + 0.75 * u, 1.16 + 0.8 * u, -0.62 - 0.2 * u), 0.6, 0.71, { rot: -0.1 + 0.3 * u }); held("nte", 300, 230, noteD, R4(-0.95, 0, -0.9), 0, 0.99, 0, 0.3); break; }
    case 34: { // out comes the machinery
      veh("model", "bare", O3(0.6, 0.05 * Math.sin(t * 2), -8)); const x = lerp(0.05, 0.45, (t - 70.6) / 2.9); for (const [k, dx] of [[1, -0.72], [2, 0.72]] as const) P(70 + k, CO(k), `co${k}`, O3(x + dx, 0.36 + bobY(k, 8, 0.03), 5.6), { mode: "stroll", phase: q((t * 1.25 + 0.5 * k) % 1, 24), expr: k === 1 ? "tired" : "sad", headTilt: ht(k, 5, 5), facing: 1 }); card(out, "pip", 800, 120, pipeD, O3(x, 1.42 + bobY(1, 8, 0.03), 5.85), 2.1, 0.315, { rot: 0.03 * Math.sin(t * 4) }); for (const [k, xx, d] of [[0, -2.8, -2.2], [3, -2.8, 0.6]] as const) { const at = O3(xx, 0.57, d + 0.7 * (t - 72)); P(70 + k, CO(k), `co${k}`, at, { mode: "stroll", phase: q((t * 1.2 + hh(k, 3)) % 1, 24), expr: "tired", headTilt: ht(k) }); held("crw", 260, 230, (p) => { p.poly([[12, 20], [248, 20], [240, 216], [20, 216]], "#b07c44", 12); p.stroke([[20, 88], [240, 88]], 8, INKC); p.stroke([[24, 152], [236, 152]], 8, INKC); }, at, 0, 1.0, 0.12, 0.62); } drip(12, -5, 6, 1.6, 0.1, -4.3, 0.12); flyers(2, 9, -18, 3, 7); break; }
    case 35: { // summer again
      veh("model", "melt", O3(0, -0.12, -8), 0.1 * Math.sin(t * 0.6)); sunAt(2.4, 11.2, -30, 6.2 + 0.7 * pop(t, TT.T_SUM2)); const b2 = 0.05 * Math.sin(t * 3); card(out, "dck", 264, 176, duckD, O3(0.25, 2.1 + b2, -7.0), 1.15, 0.77, { rot: 0.08 * Math.sin(t * 4) }); drip(18, -4.2, 4.2, 1.5, 0.05, -5.2, 0.12); wake(-6, -5.0, 6, -5.0, 8, 2.2); card(out, "pud", 400, 400, foamD, O3(0, 0.12, -5.4), 9, 3, { flat: true, soft: true }); flyers(-2, 8, -20, 3, 6); break; }
    case 36: { // three summers
      const tp = 78.05, d = clamp01((t - tp) / 0.45), y = -0.02 - 1.0 * d * d + 0.03 * Math.sin(t * 3); veh("model", "lump", O3(0, y, -3.4), 0.3 * Math.sin(t * 0.9), { s: lerp(1.0, 0.8, clamp01((t - 75.6) / 2)) }); if (d < 1) card(out, "toy", 290, 180, toyPlane, O3(0.02, y + 0.66 - 0.05 * d, -3.3), 0.95, 0.59, { rot: 0.07 * Math.sin(t * 2.6) - 0.5 * d }); splash(1, O3(0, 0, -3.0), tp + 0.2, 1.9, 0.8); const n = t > 77.35 ? 3 : t > 77.05 ? 2 : t > 76.75 ? 1 : 0; card(out, `tly${n}`, 400, 480, tallyD(n), O3(0.86, 0.9, 3.4), 0.9, 1.08); const at = O3(-0.95, 0.36, 3.45); P(70, CO(0), "co0", at, stand(ex<Expr>(t, [0, "sad"], [78.2, "teary"]), { prop: "salute", headTilt: ht(0, 4, 2.5) })); wake(-1.8, -2.6, 1.8, -2.6, 5, 1.2); flyers(0, 7, -20, 3, 6); break; }
  }
  return out;
};
